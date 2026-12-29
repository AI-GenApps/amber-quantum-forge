/// Turn-timeout sweeping, split out of `service.ts` (task 26c) purely to
/// keep that file under the repo's per-file line limit: the shared lazy
/// timeout-application body used by every read/command path, and the Cron
/// backstop sweeper (task 19) that drives it for matches nobody is polling.

import { advanceBotTurns, botThinkMs, isBotSeat, LUDO_BOT_MIN_THINK_MS } from "./bot-mover";
import { coinTierOfMatch, seatsThatNeverActed } from "./coin-forfeit";
import { settleCoinStakeMatch } from "./coin-stake";
import type { LudoEnvironment } from "./contracts";
import { CsprngDiceSource, type LudoDiceSource } from "./dice";
import { detectAbsence, staleSeats } from "./friend-pause";
import {
  appendEvents,
  ENGINE_PHASE_TO_WIRE,
  publicStateFor,
  publishMatchView,
  recentEventsFrom,
  reconstructEngineState,
  seatExits,
} from "./match-view";
import type { LudoServiceDependencies } from "./service-types";
import {
  LUDO_NO_MATCH_SCOPE,
  type LudoMatchRow,
  type LudoPlayerRow,
  type LudoState,
  LudoStorageError,
  type LudoStore,
  ludoMatchScope,
} from "./store";
import { applyTimeoutIfExpired, computeTurnDeadline, LUDO_FORFEIT_MISS_THRESHOLD } from "./timeout";

/**
 * Cap on how many expired matches a single cron invocation
 * (`GET/POST /games/ludo/cron/sweep-timeouts`) will process, matching the
 * repo's "bounded cursor" convention for maintenance sweeps (see Merge
 * Relay's equivalent work) — the lazy per-request check is the primary
 * enforcement mechanism, so this only needs to bound worst-case work for
 * matches nobody is actively polling.
 */
export const LUDO_SWEEP_BATCH_LIMIT = 25;

/**
 * Shared lazy-check body for the GET route, every gameplay command, and
 * `claim_timeout`: no-ops for a match that is not `"active"` or whose
 * deadline has not elapsed (on a coin table a forfeited seat's turn counts
 * as elapsed at once), otherwise applies `applyTimeoutIfExpired` and
 * persists its result (events, cached scalar row fields, per-seat miss
 * counts, a fresh deadline for whichever seat now has the turn). Returns
 * whether a timeout was actually applied, which `claimTimeout` uses to
 * reject a premature claim and `sweepTimeouts` uses to count real work.
 */
export function applyLazyTimeout(
  state: LudoState,
  row: LudoMatchRow,
  playerRows: readonly LudoPlayerRow[],
  nowIso: string,
): boolean {
  if (row.friendTableId || row.status !== "active") return false;
  const sortedPlayerRows = [...playerRows].sort((a, b) => a.seat - b.seat);
  const matchState = reconstructEngineState(row, sortedPlayerRows, state.events);
  const missCounts: number[] = [];
  for (const p of sortedPlayerRows) missCounts[p.seat] = p.missCount;

  // Coin tables never auto-play an absent human to a paid win: their seats
  // forfeit (a never-connected seat on its first miss) instead of being
  // bot-filled, and a forfeited seat's turn is skipped at once rather than
  // after another full deadline (`coin-forfeit.ts`).
  const coinTable = coinTierOfMatch(state, row.matchId) !== null;
  // Free matchmaking-origin matches (task 20) bot-fill a stalled seat
  // instead of forfeiting it, for every seat that has not surrendered (a
  // quitter is never brought back); room/direct-origin matches pass no
  // eligible seats and keep task 19's forfeit-on-three-misses.
  const { surrendered } = seatExits(state.events, row.matchId);
  const botFillEligibleSeats =
    !coinTable && row.matchOrigin === "matchmaking"
      ? new Set(sortedPlayerRows.map((p) => p.seat).filter((seat) => !surrendered.has(seat)))
      : undefined;
  const turnSeat = matchState.players[matchState.currentPlayerIndex]?.seat;
  const currentSeatForfeited =
    coinTable &&
    turnSeat !== undefined &&
    (missCounts[turnSeat] ?? 0) >= LUDO_FORFEIT_MISS_THRESHOLD;

  const outcome = applyTimeoutIfExpired({
    matchState,
    missCounts,
    deadlineAt: currentSeatForfeited ? nowIso : row.turnDeadlineAt,
    now: new Date(nowIso),
    botFillEligibleSeats,
    staked: coinTable,
    forfeitOnFirstMissSeats: coinTable
      ? seatsThatNeverActed(state, row.matchId, sortedPlayerRows)
      : undefined,
  });
  if (!outcome.timedOut) return false;

  appendEvents(state, row, outcome.events, nowIso);
  row.phase = ENGINE_PHASE_TO_WIRE[outcome.matchState.phase];
  row.currentTurnSeat =
    outcome.matchState.players[outcome.matchState.currentPlayerIndex]?.seat ?? row.currentTurnSeat;
  row.sixStreak = outcome.matchState.consecutiveSixes;
  if (outcome.abandoned) row.status = "abandoned";
  else if (outcome.matchState.phase === "finished") row.status = "finished";
  row.turnDeadlineAt = outcome.matchState.phase === "finished" ? null : computeTurnDeadline(nowIso);
  row.revision += 1;
  row.updatedAt = nowIso;

  for (const p of sortedPlayerRows) {
    const updated = outcome.missCounts[p.seat];
    if (updated !== undefined) p.missCount = updated;
  }
  for (const seat of outcome.botFilledSeats) {
    const p = sortedPlayerRows.find((row_) => row_.seat === seat);
    if (p) {
      p.isBot = true;
      p.botDifficulty = p.botDifficulty ?? "medium";
    }
  }

  return true;
}

export interface LazyUpdateOutcome {
  /** Roll+move steps the server applied on behalf of bot seats. */
  botTurns: number;
  /** Whether a turn timeout was applied (never for a bot's turn). */
  timedOut: boolean;
  paused?: boolean;
}

/**
 * The full lazy-maintenance body every read/command/sweep path runs: first
 * plays any bot turns that are due (`advanceBotTurns`), then applies a turn
 * timeout — but only when the turn belongs to a human seat. A bot's pending
 * turn never times out: the bot mover plays it as soon as its think delay
 * has elapsed, so charging a bot seat a missed deadline would be wrong.
 */
export function applyLazyUpdates(
  state: LudoState,
  row: LudoMatchRow,
  playerRows: readonly LudoPlayerRow[],
  nowIso: string,
  diceSource: LudoDiceSource = new CsprngDiceSource(),
): LazyUpdateOutcome {
  const paused = detectAbsence(row, playerRows, nowIso);
  if (row.friendPause?.away.length) return { paused, botTurns: 0, timedOut: false };
  const botTurns = advanceBotTurns(state, row, playerRows, nowIso, diceSource);
  if (row.status === "active" && isBotSeat(playerRows, row.currentTurnSeat)) {
    return { botTurns, timedOut: false };
  }
  return { botTurns, timedOut: applyLazyTimeout(state, row, playerRows, nowIso) };
}

/**
 * Whether `applyLazyUpdates` could change anything for `row` at `nowIso`:
 * a due bot step (the bot's think delay has elapsed) or a human turn past
 * its deadline (or, on a coin table, a forfeited seat's turn, which is
 * skipped at once). Conservative: it may say `true` when nothing ends up
 * applied, never `false` when something would be. Lets a poll read the
 * match without a write transaction in the common case.
 */
export function lazyUpdateMayBeDue(
  state: LudoState,
  row: LudoMatchRow,
  playerRows: readonly LudoPlayerRow[],
  nowIso: string,
): boolean {
  if (row.status !== "active") return false;
  const nowMs = Date.parse(nowIso);
  if (staleSeats(row, playerRows, nowMs).length) return true;
  if (row.friendPause?.away.length) return false;
  if (isBotSeat(playerRows, row.currentTurnSeat)) {
    const turnStartMs = Date.parse(row.updatedAt);
    return (
      !Number.isFinite(turnStartMs) || turnStartMs + botThinkMs(row, row.currentTurnSeat) <= nowMs
    );
  }
  if (row.turnDeadlineAt !== null) {
    const deadlineMs = Date.parse(row.turnDeadlineAt);
    if (!Number.isFinite(deadlineMs) || deadlineMs <= nowMs) return true;
  }
  return (
    playerRows.some(
      (p) => p.seat === row.currentTurnSeat && p.missCount >= LUDO_FORFEIT_MISS_THRESHOLD,
    ) && coinTierOfMatch(state, row.matchId) !== null
  );
}

export interface AdvanceMatchOutcome {
  /** Whether a bot step or a timeout was actually applied. */
  applied: boolean;
  /** Whose action the advance was: a bot's turn, or a human who missed theirs. */
  subjectKind: "bot" | "human";
}

/**
 * Advances one match once: plays every bot turn that is due and applies a turn timeout, in one
 * transaction, then settles a finished coin table and fans the new state out. Idempotent: a
 * match nothing is due for is left untouched, and a concurrent writer that got there first
 * (`ludo_match_conflict`) already did the work. Shared by the cron backstop below and the
 * match-service advance handler (relay timer or deadline sweep).
 */
export async function advanceMatch(
  store: LudoStore,
  environment: LudoEnvironment,
  matchId: string,
  dependencies: LudoServiceDependencies = {},
  nowIso: string = new Date().toISOString(),
): Promise<AdvanceMatchOutcome> {
  let outcome: {
    applied: boolean;
    subjectKind: "bot" | "human";
    matchState: ReturnType<typeof publicStateFor> | null;
    recentEvents?: ReturnType<typeof recentEventsFrom>;
  };
  try {
    outcome = await store.transact(
      environment,
      async (state) => {
        const row = state.matches.find((m) => m.matchId === matchId);
        if (!row) return { applied: false, subjectKind: "human", matchState: null };
        const playerRows = state.players.filter((p) => p.matchId === matchId);
        const lazy = applyLazyUpdates(state, row, playerRows, nowIso, dependencies.diceSource);
        const applied = !!lazy.paused || lazy.timedOut || lazy.botTurns > 0;
        const subjectKind = lazy.paused || lazy.timedOut ? "human" : "bot";
        if (!applied) return { applied, subjectKind, matchState: null };
        return {
          applied,
          subjectKind,
          matchState: publicStateFor(state, row),
          recentEvents: recentEventsFrom(state, matchId),
        };
      },
      ludoMatchScope(matchId),
    );
  } catch (cause) {
    // Another writer (a live request) advanced this match first: it has already done the work.
    if (cause instanceof LudoStorageError && cause.code === "ludo_match_conflict") {
      return { applied: false, subjectKind: "human" };
    }
    throw cause;
  }
  if (outcome.applied && outcome.matchState) {
    // The backstop sweeper is exactly the "timeout sweeper" integration point task 26c's refund
    // path must reach: a coin-stake match nobody is polling still gets its escrow
    // refunded/paid-out here, never left stuck.
    await settleCoinStakeMatch(store, environment, outcome.matchState, dependencies);
    await publishMatchView(
      store,
      environment,
      outcome.matchState,
      dependencies,
      outcome.recentEvents,
    );
  }
  return { applied: outcome.applied, subjectKind: outcome.subjectKind };
}

/**
 * Cron sweeper backstop (`GET/POST /games/ludo/cron/sweep-timeouts`,
 * task 19): scans one environment's matches for ones whose deadline has
 * already elapsed, bounded to `limit` per invocation (oldest deadline
 * first), and applies the identical `advanceMatch` transition to each.
 * A match another request (or a previous sweep) already resolved is simply
 * a no-op here — see `applyLazyTimeout`'s idempotency note — so repeated
 * sweeps never double-apply a timeout. Matches without a deadline row (started before
 * the match service existed) are still reached through here.
 */
export async function sweepTimeouts(
  store: LudoStore,
  environment: LudoEnvironment,
  limit: number = LUDO_SWEEP_BATCH_LIMIT,
  dependencies: LudoServiceDependencies = {},
): Promise<number> {
  const nowIso = new Date().toISOString();
  // Coarse prefilter: a bot cannot be due sooner than the shortest think time. The exact
  // per-move delay is checked by `advanceMatch`.
  const botDueIso = new Date(Date.parse(nowIso) - LUDO_BOT_MIN_THINK_MS).toISOString();
  const candidateMatchIds = await store.read(
    environment,
    async (state) => {
      // Due for a timeout (deadline elapsed) or due for a bot move (the
      // current seat is a bot whose think delay has elapsed).
      const botDue = (m: LudoMatchRow): boolean =>
        m.updatedAt <= botDueIso &&
        isBotSeat(
          state.players.filter((p) => p.matchId === m.matchId),
          m.currentTurnSeat,
        );
      return state.matches
        .filter(
          (m) =>
            m.status === "active" &&
            ((m.friendTableId &&
              staleSeats(
                m,
                state.players.filter((s) => s.matchId === m.matchId),
                Date.parse(nowIso),
              ).length > 0) ||
              (!m.friendPause?.away.length &&
                ((m.turnDeadlineAt !== null && m.turnDeadlineAt < nowIso) || botDue(m)))),
        )
        .sort((a, b) =>
          (a.turnDeadlineAt ?? a.updatedAt).localeCompare(b.turnDeadlineAt ?? b.updatedAt),
        )
        .slice(0, limit)
        .map((m) => m.matchId);
    },
    LUDO_NO_MATCH_SCOPE,
  );

  let swept = 0;
  for (const matchId of candidateMatchIds) {
    const outcome = await advanceMatch(store, environment, matchId, dependencies);
    if (outcome.applied) swept += 1;
  }
  return swept;
}
