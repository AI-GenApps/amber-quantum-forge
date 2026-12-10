/// Turn-timeout enforcement (task 19): pure functions layered on top of the
/// task 17 engine, independent of `LudoStore` so they are unit-testable in
/// isolation (see `timeout.test.ts`). The one exception is
/// `applySurrenderInState` at the bottom, the store-row persistence wrapper
/// around the pure `applySurrender` (shared by the player command and the
/// debug admin route).
///
/// This is deliberately *not* folded into `engine.ts`'s pure gameplay
/// functions: forfeiture/abandonment are server-only maintenance concerns
/// that have no Dart-engine counterpart (the Dart `ludo_rules` package is
/// replayed for parity against roll/move fixtures only — see `engine.ts`'s
/// file header), so introducing them there would risk the parity mechanism
/// treating them as engine drift. Instead this module consumes the engine's
/// `LudoMatchState` and produces a new one using its own turn-advance logic,
/// which additionally skips forfeited seats (something `engine.ts`'s
/// internal `advanceTurn` has no concept of).
import { advanceToNextUnskippedSeat, currentPlayer } from "./engine";
import type { LudoMatchState, LudoReplayEvent } from "./engine-model";
import { LudoError, LudoWrongPhaseError } from "./errors";
import { appendEvents, ENGINE_PHASE_TO_WIRE, reconstructEngineState } from "./match-view";
import type { LudoMatchRow, LudoPlayerRow, LudoState } from "./store";

/** How long a seated player has to roll or move before their turn times out. */
export const LUDO_TURN_TIMEOUT_MS = 30_000;

/** Consecutive missed deadlines before a seat is forfeited. */
export const LUDO_FORFEIT_MISS_THRESHOLD = 3;

/** Computes the ISO turn deadline `LUDO_TURN_TIMEOUT_MS` after `nowIso`. */
export function computeTurnDeadline(nowIso: string): string {
  return new Date(Date.parse(nowIso) + LUDO_TURN_TIMEOUT_MS).toISOString();
}

export interface LudoTimeoutContext {
  /** The reconstructed engine state, as of right now (before any timeout is applied). */
  readonly matchState: LudoMatchState;
  /** Current `ludo_players.miss_count` for every seat, indexed by seat number. */
  readonly missCounts: readonly number[];
  /** `ludo_matches.turn_deadline_at`, or `null` if no deadline is currently tracked. */
  readonly deadlineAt: string | null;
  readonly now: Date;
  /**
   * Seats that must never be forfeited on crossing
   * `LUDO_FORFEIT_MISS_THRESHOLD` (task 20): the caller (`service.ts`)
   * passes every seat of a matchmaking-origin match here so a
   * disconnecting/stalled player is bot-filled instead of forfeited. A
   * seat in this set that crosses the threshold has its miss count reset
   * to 0 (so it is not immediately re-flagged) and is reported in
   * `botFilledSeats` instead of `forfeitedSeats`; the match continues
   * with that seat still an active participant in turn rotation. Omitted
   * (or empty) for a direct/room-origin match, which keeps task 19's
   * existing forfeit-on-three-misses behavior unchanged.
   */
  readonly botFillEligibleSeats?: ReadonlySet<number>;
}

export interface LudoTimeoutOutcome {
  /** Whether `deadlineAt` had actually elapsed as of `now` (a no-op result otherwise). */
  readonly timedOut: boolean;
  readonly matchState: LudoMatchState;
  readonly events: readonly LudoReplayEvent[];
  /** Updated per-seat miss counts (only ever changed for the seat whose turn just timed out). */
  readonly missCounts: readonly number[];
  /** Seats forfeited as a *result* of this call (usually empty or a single seat). */
  readonly forfeitedSeats: readonly number[];
  /** Seats bot-filled (task 20) as a *result* of this call, in place of forfeiture. */
  readonly botFilledSeats: readonly number[];
  readonly abandoned: boolean;
}

function noop(ctx: LudoTimeoutContext): LudoTimeoutOutcome {
  return {
    timedOut: false,
    matchState: ctx.matchState,
    events: [],
    missCounts: ctx.missCounts,
    forfeitedSeats: [],
    botFilledSeats: [],
    abandoned: false,
  };
}

/**
 * Applies the `turn_timed_out` transition described in this task's
 * Context/Decisions if — and only if — `ctx.deadlineAt` has actually
 * elapsed as of `ctx.now`. Both the lazy per-request check (`service.ts`'s
 * `applyLazyTimeout`) and the explicit `claim_timeout` command drive this
 * same function, so their results are byte-for-byte identical and the
 * function is idempotent: calling it again immediately afterwards (deadline
 * freshly reset, or the match no longer active) is a no-op.
 */
export function applyTimeoutIfExpired(ctx: LudoTimeoutContext): LudoTimeoutOutcome {
  if (ctx.matchState.phase === "finished") return noop(ctx);
  if (ctx.deadlineAt === null) return noop(ctx);
  if (ctx.now.getTime() < Date.parse(ctx.deadlineAt)) return noop(ctx);

  const timedOutSeat = currentPlayer(ctx.matchState).seat;
  const events: LudoReplayEvent[] = [{ type: "turnTimedOut", seat: timedOutSeat }];
  const missCounts = [...ctx.missCounts];
  missCounts[timedOutSeat] = (missCounts[timedOutSeat] ?? 0) + 1;

  const forfeitedSeats: number[] = [];
  const botFilledSeats: number[] = [];
  for (const player of ctx.matchState.players) {
    if ((missCounts[player.seat] ?? 0) >= LUDO_FORFEIT_MISS_THRESHOLD) {
      if (ctx.botFillEligibleSeats?.has(player.seat)) {
        botFilledSeats.push(player.seat);
        // Reset so the seat is not immediately re-flagged next turn; it
        // must miss another full streak before this branch fires again.
        missCounts[player.seat] = 0;
      } else {
        forfeitedSeats.push(player.seat);
      }
    }
  }
  const newlyForfeited = forfeitedSeats.includes(timedOutSeat) ? [timedOutSeat] : [];
  for (const seat of newlyForfeited) {
    events.push({ type: "seatForfeited", seat });
  }
  const newlyBotFilled = botFilledSeats.includes(timedOutSeat) ? [timedOutSeat] : [];

  const inactive = new Set<number>([...ctx.matchState.winnerOrder, ...forfeitedSeats]);
  const remainingActive = ctx.matchState.players.filter((p) => !inactive.has(p.seat));

  let matchState = ctx.matchState;
  let abandoned = false;

  if (remainingActive.length === 0) {
    abandoned = true;
    matchState = { ...matchState, phase: "finished", currentRoll: null };
    events.push({ type: "matchAbandoned" });
  } else if (remainingActive.length === 1) {
    const winnerSeat = remainingActive[0].seat;
    const losingSeatsInOrder = forfeitedSeats.filter((s) => s !== winnerSeat).sort((a, b) => a - b);
    const winnerOrder = [...ctx.matchState.winnerOrder, winnerSeat, ...losingSeatsInOrder];
    matchState = { ...matchState, phase: "finished", currentRoll: null, winnerOrder };
    events.push({ type: "matchFinished", winnerOrder });
  } else {
    matchState = advanceToNextUnskippedSeat(matchState, inactive);
  }

  return {
    timedOut: true,
    matchState,
    events,
    missCounts,
    forfeitedSeats: newlyForfeited,
    botFilledSeats: newlyBotFilled,
    abandoned,
  };
}

export interface LudoSurrenderOutcome {
  readonly matchState: LudoMatchState;
  /** `seatForfeited` for the surrendering seat, plus `matchFinished` when that ends the match. */
  readonly events: readonly LudoReplayEvent[];
  readonly finished: boolean;
}

/**
 * Voluntary surrender: forfeits `seat` right now (no deadline involved, and
 * never bot-filled - unlike `applyTimeoutIfExpired`'s matchmaking branch).
 * `previouslyForfeited` are seats already forfeited earlier in the match
 * (derived from `seatForfeited` events by the caller). If at most one seat
 * is still in play afterwards the match finishes with that seat winning
 * (`winnerOrder` = already-placed seats, the winner, then every forfeited
 * seat in seat order); otherwise it continues, rotating to the next
 * non-forfeited seat when the surrendering seat held the turn.
 */
export function applySurrender(
  matchState: LudoMatchState,
  seat: number,
  previouslyForfeited: ReadonlySet<number> = new Set(),
): LudoSurrenderOutcome {
  if (matchState.phase === "finished") throw new Error("The match has already finished");
  if (!matchState.players.some((p) => p.seat === seat)) {
    throw new Error(`Seat ${seat} is not in this match`);
  }
  if (matchState.winnerOrder.includes(seat) || previouslyForfeited.has(seat)) {
    throw new Error(`Seat ${seat} has already left the match`);
  }

  const forfeited = new Set<number>([...previouslyForfeited, seat]);
  const inactive = new Set<number>([...matchState.winnerOrder, ...forfeited]);
  const remainingActive = matchState.players.filter((p) => !inactive.has(p.seat));
  const events: LudoReplayEvent[] = [{ type: "seatForfeited", seat }];

  if (remainingActive.length <= 1) {
    const placed = new Set(matchState.winnerOrder);
    const losers = Array.from(forfeited)
      .filter((s) => !placed.has(s))
      .sort((a, b) => a - b);
    const winnerOrder = [
      ...matchState.winnerOrder,
      ...remainingActive.map((p) => p.seat),
      ...losers,
    ];
    events.push({ type: "matchFinished", winnerOrder });
    return {
      matchState: { ...matchState, phase: "finished", currentRoll: null, winnerOrder },
      events,
      finished: true,
    };
  }

  const next =
    currentPlayer(matchState).seat === seat
      ? advanceToNextUnskippedSeat(matchState, inactive)
      : matchState;
  return { matchState: next, events, finished: false };
}

/**
 * Applies a voluntary surrender of `seat` to the match inside the caller's
 * open transaction: forfeits the seat (`applySurrender`), appends its
 * events and updates the cached row fields exactly like the timeout path.
 * Shared by the player `surrender` command and the debug admin route. Never
 * bot-fills, so it also ends matchmaking-origin matches (unlike a timeout).
 * The seat's miss count is pinned at the forfeit threshold so a later
 * timeout on that seat treats it as already forfeited.
 */
export function applySurrenderInState(
  state: LudoState,
  row: LudoMatchRow,
  playerRows: readonly LudoPlayerRow[],
  seat: number,
  nowIso: string,
): void {
  if (row.status !== "active") throw new LudoWrongPhaseError("The match is not active");
  const sorted = [...playerRows].sort((a, b) => a.seat - b.seat);
  if (!sorted.some((p) => p.seat === seat)) {
    throw new LudoError(400, "ludo_invalid_command", `Seat ${seat} is not in this match`);
  }
  const matchState = reconstructEngineState(row, sorted, state.events);
  const previouslyForfeited = new Set<number>();
  for (const e of state.events) {
    if (e.matchId === row.matchId && e.eventType === "seat_forfeited") {
      previouslyForfeited.add((e.payload as { seat: number }).seat);
    }
  }
  if (matchState.winnerOrder.includes(seat) || previouslyForfeited.has(seat)) {
    throw new LudoWrongPhaseError("The seat has already left the match");
  }
  const outcome = applySurrender(matchState, seat, previouslyForfeited);
  const prevTurnSeat = row.currentTurnSeat;
  appendEvents(state, row, outcome.events, nowIso);
  row.phase = ENGINE_PHASE_TO_WIRE[outcome.matchState.phase];
  row.currentTurnSeat =
    outcome.matchState.players[outcome.matchState.currentPlayerIndex]?.seat ?? prevTurnSeat;
  row.sixStreak = outcome.matchState.consecutiveSixes;
  if (outcome.finished) {
    row.status = "finished";
    row.turnDeadlineAt = null;
  } else if (row.currentTurnSeat !== prevTurnSeat) {
    row.turnDeadlineAt = computeTurnDeadline(nowIso);
  }
  row.revision += 1;
  row.updatedAt = nowIso;
  const seatRow = sorted.find((p) => p.seat === seat);
  if (seatRow) seatRow.missCount = LUDO_FORFEIT_MISS_THRESHOLD;
}
