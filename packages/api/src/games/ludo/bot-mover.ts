/// Server-side bot mover. Bot-filled online matches (`ludo_players.is_bot`,
/// set by matchmaking bot-fill and by timeout bot-fill) have no client
/// driving them, so the server plays a bot seat itself: roll, then choose a
/// move with a simple strategy.
///
/// There is no always-on process (serverless), so bot turns are applied
/// *lazily*: on any match read, command or Cron sweep, `advanceBotTurns`
/// plays every bot turn that is already due. A bot turn is due once
/// its think delay (`botThinkMs`) has elapsed since that turn began (`row.updatedAt` is
/// when the turn began), which gives the human-feeling delay. When several
/// bot turns are due at once (consecutive bot seats, or nobody read for a
/// while) they are applied back to back, each stamped a think delay
/// after the previous one, so the recorded events carry staggered timestamps
/// that clients can animate in order. The loop is bounded by
/// `LUDO_BOT_MAX_STEPS_PER_PASS`; whatever is left is picked up by the next
/// read.
///
/// Think time is a per-move log-normal draw (`thinkTimeMs`, median 1.4 s, 0.6-3.5 s) seeded by the
/// match, seat and revision, so a retried request reproduces the same delay. Each bot plays
/// by its stored difficulty: with the probability of that level (`BLUNDER_RATE`) it picks a
/// legal move other than its best one.
///
/// Bots only ever act on a seat whose player row has `isBot === true`; a
/// human seat is never touched. Bot rolls draw from the supplied dice source
/// (CSPRNG by default) and never consume the debug scripted-dice queue.
import {
  type BotDifficulty,
  LUDO_THINK_PROFILE,
  shouldBlunder,
  thinkTimeMs,
} from "@repo/match-core";
import type { LudoDiceSource } from "./dice";
import {
  absoluteCellOf,
  applyMove,
  currentPlayer,
  type LudoMatchState as EngineMatchState,
  isOnSharedTrack,
  isSafeCell,
  LUDO_YARD_PATH_POSITION,
  type LudoReplayEvent,
  legalMoves,
  rollDice,
  tokenState,
  withSurrenderRules,
} from "./engine";
import {
  appendEvents,
  ENGINE_PHASE_TO_WIRE,
  reconstructEngineState,
  seatExits,
} from "./match-view";
import type { LudoMatchRow, LudoPlayerRow, LudoState } from "./store";
import { computeTurnDeadline } from "./timeout";

/** Shortest and longest a bot ever thinks (the core Ludo profile's range). */
export const LUDO_BOT_MIN_THINK_MS = LUDO_THINK_PROFILE.minMs;
export const LUDO_BOT_MAX_THINK_MS = LUDO_THINK_PROFILE.maxMs;

/**
 * How long the bot on `seat` thinks before it plays the turn that began at `row.updatedAt`.
 * Deterministic per move: the seed holds the match, the seat and the row revision.
 */
export function botThinkMs(row: Pick<LudoMatchRow, "matchId" | "revision">, seat: number): number {
  return thinkTimeMs(`${row.matchId}:${seat}:${row.revision}`, LUDO_THINK_PROFILE);
}

/** The difficulty a bot seat plays at. A takeover seat has none stored and plays `medium`. */
export function botDifficultyOf(playerRows: readonly LudoPlayerRow[], seat: number): BotDifficulty {
  const stored = playerRows.find((p) => p.seat === seat)?.botDifficulty;
  return stored === "easy" || stored === "hard" ? stored : "medium";
}

/** Upper bound on bot roll+move steps applied by one `advanceBotTurns` call. */
export const LUDO_BOT_MAX_STEPS_PER_PASS = 24;

/** Subject prefix of a server-created bot (matchmaking bot-fill). A human's
 * subject is a Firebase uid and never carries it. */
export const LUDO_BOT_SUBJECT_PREFIX = "bot:";

/**
 * Whether `subject` is a server-created bot, as opposed to a human seat the
 * server is auto-playing after a timeout bot-fill (`sweep.ts` flips that
 * seat's `isBot` but keeps the human's subject). Wallet code must use this,
 * never `isBot`: a bot-filled human still owns the seat, paid its entry fee
 * and is owed any payout or reward it wins.
 */
export function isServerBotSubject(subject: string | null | undefined): boolean {
  return subject?.startsWith(LUDO_BOT_SUBJECT_PREFIX) === true;
}

/** Whether `seat` is currently played by the server (a real bot, or a human
 * seat bot-filled after repeated timeouts). */
export function isBotSeat(playerRows: readonly LudoPlayerRow[], seat: number): boolean {
  return playerRows.some((p) => p.seat === seat && p.isBot === true);
}

/**
 * Picks which legal token a bot moves, in priority order:
 * capture (most captures first) > finish a token > enter from the yard >
 * advance the furthest token, preferring a move that lands on a safe cell
 * (a safe square or the private home column). Ties go to the lowest token id,
 * so the choice is deterministic for a given state. Requires a pending roll
 * with at least one legal move.
 */
export function chooseBotMove(
  state: EngineMatchState,
  skill?: { difficulty: BotDifficulty; seed: string },
): number {
  const moves = legalMoves(state);
  if (moves.length === 0) throw new Error("chooseBotMove called with no legal move");
  const player = currentPlayer(state);
  let bestId = moves[0];
  let bestScore = Number.NEGATIVE_INFINITY;
  const scored: Array<{ tokenId: number; score: number }> = [];
  for (const tokenId of moves) {
    const token = player.tokens.find((t) => t.id === tokenId);
    if (!token) continue;
    const outcome = applyMove(state, tokenId);
    const captures = outcome.events.filter((e) => e.type === "tokenCaptured").length;
    const finishes = outcome.events.some((e) => e.type === "tokenFinished");
    const enters = tokenState(token, state.ruleset) === "yard";
    const moved = outcome.events.find((e) => e.type === "tokenMoved");
    const landing = moved?.type === "tokenMoved" ? moved.to : token.pathPosition;
    const safe =
      !isOnSharedTrack(state.ruleset, landing) || isSafeCell(absoluteCellOf(player.color, landing));
    const score =
      captures * 10_000 +
      (finishes ? 5_000 : 0) +
      (enters ? 3_000 : 0) +
      (safe ? 500 : 0) +
      (token.pathPosition === LUDO_YARD_PATH_POSITION ? 0 : token.pathPosition);
    scored.push({ tokenId, score });
    if (score > bestScore) {
      bestScore = score;
      bestId = tokenId;
    }
  }
  // A blunder plays the best of the strictly worse legal moves (never a random pick, so a weak
  // bot still looks like a person making a worse choice, not like noise). When every legal move
  // is equally good (entering any of four yard tokens) there is nothing to blunder.
  if (skill && shouldBlunder(skill.seed, skill.difficulty)) {
    const worse = scored.filter((move) => move.score < bestScore);
    if (worse.length > 0) {
      let second = worse[0];
      for (const move of worse) if (move.score > second.score) second = move;
      return second.tokenId;
    }
  }
  return bestId;
}

/**
 * Plays one bot turn step against `engine`: a roll when the phase is
 * `awaitingRoll`, then (if the roll left a legal move) the chosen move.
 * Returns the resulting engine state and every event produced.
 */
function playBotStep(
  engine: EngineMatchState,
  dice: LudoDiceSource,
  skill: { difficulty: BotDifficulty; seed: string },
): { next: EngineMatchState; events: LudoReplayEvent[] } {
  const events: LudoReplayEvent[] = [];
  let state = engine;
  if (state.phase === "awaitingRoll") {
    const rolled = rollDice(state, dice);
    events.push(...rolled.events);
    state = rolled.state;
  }
  if (state.phase === "awaitingMove") {
    const moved = applyMove(state, chooseBotMove(state, skill));
    events.push(...moved.events);
    state = moved.state;
  }
  return { next: state, events };
}

function persistStep(
  state: LudoState,
  row: LudoMatchRow,
  next: EngineMatchState,
  events: readonly LudoReplayEvent[],
  iso: string,
): void {
  appendEvents(state, row, events, iso);
  row.phase = ENGINE_PHASE_TO_WIRE[next.phase];
  row.currentTurnSeat = next.players[next.currentPlayerIndex].seat;
  row.sixStreak = next.consecutiveSixes;
  if (row.friendPause) row.friendPause.placed = [...next.winnerOrder];
  if (next.phase === "finished") {
    row.status = "finished";
    row.turnDeadlineAt = null;
  } else {
    row.turnDeadlineAt = row.friendTableId ? null : computeTurnDeadline(iso);
  }
  row.revision += 1;
  row.updatedAt = iso;
}

/**
 * Applies every bot turn that is due as of `nowIso` (see the file header),
 * mutating `state`/`row` in place exactly like a player's command would.
 * Returns the number of roll+move steps applied (`0` when it is a human's
 * turn, the match is not active, or the bot's think delay has not elapsed).
 */
export function advanceBotTurns(
  state: LudoState,
  row: LudoMatchRow,
  playerRows: readonly LudoPlayerRow[],
  nowIso: string,
  dice: LudoDiceSource,
): number {
  const sortedPlayers = [...playerRows].sort((a, b) => a.seat - b.seat);
  const nowMs = Date.parse(nowIso);
  let steps = 0;
  while (
    !row.friendPause?.away.length &&
    steps < LUDO_BOT_MAX_STEPS_PER_PASS &&
    row.status === "active" &&
    isBotSeat(sortedPlayers, row.currentTurnSeat)
  ) {
    const turnStartMs = Date.parse(row.updatedAt);
    if (!Number.isFinite(turnStartMs) || !Number.isFinite(nowMs)) break;
    const actAtMs = turnStartMs + botThinkMs(row, row.currentTurnSeat);
    if (actAtMs > nowMs) break;

    const engine = reconstructEngineState(row, sortedPlayers, state.events);
    if (engine.phase === "finished") break;
    // Defensive: the cached `currentTurnSeat` must agree with the replayed
    // state; if it ever drifts, never move on a seat we cannot vouch for.
    if (currentPlayer(engine).seat !== row.currentTurnSeat) break;

    const actIso = new Date(actAtMs).toISOString();
    const step = playBotStep(engine, dice, {
      difficulty: botDifficultyOf(sortedPlayers, row.currentTurnSeat),
      seed: `${row.matchId}:${row.currentTurnSeat}:${row.revision}`,
    });
    const { forfeited, surrendered } = seatExits(state.events, row.matchId);
    const { next, events } = withSurrenderRules(step.next, step.events, surrendered, forfeited);
    persistStep(state, row, next, events, actIso);
    steps += 1;

    // Hand-off: when the turn now belongs to a human (or the match ended),
    // that turn began *now* (real time), so its deadline must not be eaten
    // by the catch-up. Bot-to-bot hand-offs keep the virtual stamp so the
    // next bot's think delay continues from where this step left off.
    const nextIsBot = row.status === "active" && isBotSeat(sortedPlayers, row.currentTurnSeat);
    if (!nextIsBot) {
      row.updatedAt = nowIso;
      row.turnDeadlineAt =
        row.status === "active" && !row.friendTableId ? computeTurnDeadline(nowIso) : null;
    }
  }
  return steps;
}
