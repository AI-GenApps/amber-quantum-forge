import { type BotMoveRequest, type BotMoveResult, chooseBotMove } from "./bot-engine";
import { applyMoveClock } from "./clock";
import type { ChessColor, ChessMatchRecord } from "./contracts";
import { botMoveDueMs } from "./deadlines";
import { movesOf, parseUci, plyOf, replay } from "./game-ops";
import { applyTimeout, commitMove, emit, type OpCtx, persist } from "./match-ops";
import type { ChessTx } from "./store";

/// The server bot playing its seat (epic 33, `bot-policy.md`). No process runs between requests,
/// so a bot's reply is applied by whatever reaches the match once it is due: the relay timer or
/// the deadline cron (`advance`), or any read or command (`applyDue`). The bot is charged the
/// think time the persona sampled (its clock is settled against the due instant), but the move
/// itself, and so the start of the human's turn and clock, is stamped when it is applied: a
/// reply noticed late never costs the human the delay in noticing it.

/** Picks a bot's move for a position. Injected so tests control strength and timing. */
export type BotChooser = (request: BotMoveRequest) => Pick<BotMoveResult, "uci">;

export const defaultBotChooser: BotChooser = (request) => chooseBotMove(request);

/** The bot's seat uid in `match` (the caller knows `match.botColor` is set). */
const botUidOf = (match: ChessMatchRecord): string =>
  match.botColor === "white" ? match.whiteUid : match.blackUid;

/** Plays the bot's reply when it is the bot's turn and its think time has passed. */
export const applyBotMove = async (
  tx: ChessTx,
  ctx: OpCtx,
  match: ChessMatchRecord,
  choose: BotChooser,
): Promise<boolean> => {
  const due = botMoveDueMs(match);
  if (due === null || due > ctx.now.getTime()) return false;
  const color = match.botColor as ChessColor;
  const botUid = botUidOf(match);
  const ply = plyOf(match);
  const game = replay(match);
  const chosen = choose({
    fen: match.fen,
    movesUci: movesOf(match),
    rating: match.botPersona?.rating ?? 1200,
    seed: `${match.id}:${ply}`,
  });
  const move = parseUci(game, chosen.uci);
  if (!move) throw new Error(`chess bot chose an illegal move: ${chosen.uci}`);
  const clock = applyMoveClock(
    {
      baseSeconds: match.baseSeconds,
      incrementSeconds: match.incrementSeconds,
      ply,
      mover: color === "white" ? match.whiteMs : match.blackMs,
      turnStartedAt: match.turnStartedAt.getTime(),
    },
    // The bot is charged its think time only (up to `due`), never the delay in applying the move.
    due,
  );
  // The think time is capped well below the bot's clock, so this never flags it.
  if (clock.flagged) return false;
  const played = game.play(move);
  if (!played.ok) throw new Error(`chess bot chose an illegal move: ${chosen.uci}`);

  // A person's pending draw offer is answered by declining it, as a person who plays on would.
  if (match.drawOfferBy && match.drawOfferBy !== botUid) {
    match.drawOfferBy = null;
    await emit(tx, ctx, match, { type: "draw_declined", actorUid: botUid, payload: { by: color } });
    await persist(tx, ctx, match);
  }
  await commitMove(tx, ctx, match, {
    uid: botUid,
    color,
    uci: chosen.uci,
    ply,
    game,
    entry: played.entry,
    remainingMs: clock.remainingMs,
  });
  return true;
};

export interface DueOutcome {
  /** The bot played a move. */
  botMoved: boolean;
  /** The match ended on time (or by the untimed inactivity rule, or an unstarted game aborted). */
  timedOut: boolean;
}

/**
 * Brings a match up to `ctx.now`: the bot's due reply first (it happened before anything that
 * is only noticed now), then the lazy timeout of whoever is on move.
 */
export const applyDue = async (
  tx: ChessTx,
  ctx: OpCtx,
  match: ChessMatchRecord,
  choose: BotChooser,
): Promise<DueOutcome> => {
  const botMoved = await applyBotMove(tx, ctx, match, choose);
  const timedOut = await applyTimeout(tx, ctx, match);
  return { botMoved, timedOut };
};
