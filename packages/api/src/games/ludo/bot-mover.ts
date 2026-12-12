/// Server-side bot mover. Bot-filled online matches (`ludo_players.is_bot`,
/// set by matchmaking bot-fill and by timeout bot-fill) have no client
/// driving them, so the server plays a bot seat itself: roll, then choose a
/// move with a simple strategy.
///
/// There is no always-on process (serverless), so bot turns are applied
/// *lazily*: on any match read, command or Cron sweep, `advanceBotTurns`
/// plays every bot turn that is already due. A bot turn is due once
/// `LUDO_BOT_THINK_MS` has elapsed since that turn began (`row.updatedAt` is
/// when the turn began), which gives the human-feeling delay. When several
/// bot turns are due at once (consecutive bot seats, or nobody read for a
/// while) they are applied back to back, each stamped `LUDO_BOT_THINK_MS`
/// after the previous one, so the recorded events carry staggered timestamps
/// that clients can animate in order. The loop is bounded by
/// `LUDO_BOT_MAX_STEPS_PER_PASS`; whatever is left is picked up by the next
/// read.
///
/// Bots only ever act on a seat whose player row has `isBot === true`; a
/// human seat is never touched. Bot rolls draw from the supplied dice source
/// (CSPRNG by default) and never consume the debug scripted-dice queue.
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

/** How long a bot "thinks" before its turn is applied. */
export const LUDO_BOT_THINK_MS = 1_200;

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
export function chooseBotMove(state: EngineMatchState): number {
  const moves = legalMoves(state);
  if (moves.length === 0) throw new Error("chooseBotMove called with no legal move");
  const player = currentPlayer(state);
  let bestId = moves[0];
  let bestScore = Number.NEGATIVE_INFINITY;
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
    if (score > bestScore) {
      bestScore = score;
      bestId = tokenId;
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
): { next: EngineMatchState; events: LudoReplayEvent[] } {
  const events: LudoReplayEvent[] = [];
  let state = engine;
  if (state.phase === "awaitingRoll") {
    const rolled = rollDice(state, dice);
    events.push(...rolled.events);
    state = rolled.state;
  }
  if (state.phase === "awaitingMove") {
    const moved = applyMove(state, chooseBotMove(state));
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
  if (next.phase === "finished") {
    row.status = "finished";
    row.turnDeadlineAt = null;
  } else {
    row.turnDeadlineAt = computeTurnDeadline(iso);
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
    steps < LUDO_BOT_MAX_STEPS_PER_PASS &&
    row.status === "active" &&
    isBotSeat(sortedPlayers, row.currentTurnSeat)
  ) {
    const turnStartMs = Date.parse(row.updatedAt);
    if (!Number.isFinite(turnStartMs) || !Number.isFinite(nowMs)) break;
    const actAtMs = turnStartMs + LUDO_BOT_THINK_MS;
    if (actAtMs > nowMs) break;

    const engine = reconstructEngineState(row, sortedPlayers, state.events);
    if (engine.phase === "finished") break;
    // Defensive: the cached `currentTurnSeat` must agree with the replayed
    // state; if it ever drifts, never move on a seat we cannot vouch for.
    if (currentPlayer(engine).seat !== row.currentTurnSeat) break;

    const actIso = new Date(actAtMs).toISOString();
    const step = playBotStep(engine, dice);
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
      row.turnDeadlineAt = row.status === "active" ? computeTurnDeadline(nowIso) : null;
    }
  }
  return steps;
}
