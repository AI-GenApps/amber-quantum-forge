/// The commands a seated player may send at any time, on their turn or not:
/// `claim_timeout` (task 19) and `surrender`. Split out of `service.ts` to
/// keep it under the repo's max-lines limit.
import { isServerBotSubject } from "./bot-mover";
import { settleCoinStakeMatch } from "./coin-stake";
import type { LudoEnvironment } from "./contracts";
import { applySurrenderRules, type LudoReplayEvent } from "./engine";
import {
  LudoForbiddenSeatError,
  LudoIdempotencyConflictError,
  LudoMatchNotFoundError,
  LudoTimeoutNotElapsedError,
  LudoWrongPhaseError,
} from "./errors";
import { changeSeats, detectAbsence, presence } from "./friend-pause";
import {
  appendEvents,
  ENGINE_PHASE_TO_WIRE,
  publicStateFor,
  publishMatchView,
  recentEventsFrom,
  reconstructEngineState,
  seatExits,
} from "./match-view";
import type { LudoCommandResult, LudoServiceDependencies } from "./service-types";
import {
  type LudoMatchRow,
  type LudoPlayerRow,
  type LudoState,
  type LudoStore,
  ludoMatchScope,
  retryOnMatchConflict,
} from "./store";
import { applyLazyUpdates } from "./sweep";
import { computeTurnDeadline, LUDO_FORFEIT_MISS_THRESHOLD } from "./timeout";

/**
 * The explicit `claim_timeout` command (task 19): any seated player may
 * call this once they observe `now > turn_deadline_at` on their own clock.
 * It drives the exact same `applyTimeoutIfExpired` transition as the lazy
 * check and is rejected with `ludo_timeout_not_elapsed` if the deadline has
 * not actually passed, so a second call with a *new* idempotency key right
 * after a successful one correctly fails rather than silently re-applying a
 * timeout that already happened; a second call with the *same* idempotency
 * key returns the identical cached result.
 */
export async function claimTimeout(
  store: LudoStore,
  environment: LudoEnvironment,
  subject: string,
  matchId: string,
  idempotencyKey: string,
  dependencies: LudoServiceDependencies = {},
): Promise<LudoCommandResult> {
  const result = await retryOnMatchConflict(() =>
    store.transact(
      environment,
      async (state) => {
        const row = state.matches.find((m) => m.matchId === matchId);
        if (!row) throw new LudoMatchNotFoundError(matchId);

        const existingCommand = state.commands.find(
          (c) => c.matchId === matchId && c.idempotencyKey === idempotencyKey,
        );
        if (existingCommand) {
          if (existingCommand.commandType !== "claim_timeout")
            throw new LudoIdempotencyConflictError();
          return {
            matchState: publicStateFor(state, row),
            idempotent: true,
            recentEvents: recentEventsFrom(state, row.matchId),
          };
        }

        const playerRows = state.players.filter((p) => p.matchId === matchId);
        const seat = playerRows.find((p) => p.subject === subject)?.seat;
        if (seat === undefined) throw new LudoForbiddenSeatError();
        if (row.status !== "active") throw new LudoWrongPhaseError("The match is not active");

        const now = new Date().toISOString();
        const { timedOut: applied, paused } = applyLazyUpdates(
          state,
          row,
          playerRows,
          now,
          dependencies.diceSource,
        );
        if (paused)
          return {
            paused,
            matchState: publicStateFor(state, row),
            idempotent: false,
            recentEvents: recentEventsFrom(state, matchId),
          };
        if (!applied) throw new LudoTimeoutNotElapsedError();

        state.commands.push({
          matchId,
          environment,
          idempotencyKey,
          commandType: "claim_timeout",
          resultSummary: { timedOutSeat: row.currentTurnSeat },
          createdAt: now,
        });

        return {
          matchState: publicStateFor(state, row),
          idempotent: false,
          recentEvents: recentEventsFrom(state, row.matchId),
        };
      },
      ludoMatchScope(matchId),
    ),
  );
  await settleCoinStakeMatch(store, environment, result.matchState, dependencies);
  await publishMatchView(store, environment, result.matchState, dependencies, result.recentEvents);
  if ("paused" in result) throw new LudoTimeoutNotElapsedError();
  return { matchState: result.matchState, idempotent: result.idempotent };
}

/**
 * The `surrender` command: the caller's seat forfeits at once, on their turn
 * or not, so a 2-seat match ends with the other seat winning and a 3-4 seat
 * match continues without the quitter. Due bot turns and timeouts are
 * applied first; if that (or anything earlier) already ended the match,
 * there is nothing left to forfeit and the call succeeds unchanged, so a
 * client retry never turns into an error.
 */
export async function surrenderMatch(
  store: LudoStore,
  environment: LudoEnvironment,
  subject: string,
  matchId: string,
  idempotencyKey: string,
  dependencies: LudoServiceDependencies = {},
): Promise<LudoCommandResult> {
  const result = await retryOnMatchConflict(() =>
    store.transact(
      environment,
      async (state) => {
        const row = state.matches.find((m) => m.matchId === matchId);
        if (!row) throw new LudoMatchNotFoundError(matchId);
        const snapshot = (idempotent: boolean) => ({
          matchState: publicStateFor(state, row),
          idempotent,
          recentEvents: recentEventsFrom(state, row.matchId),
        });

        const existingCommand = state.commands.find(
          (c) => c.matchId === matchId && c.idempotencyKey === idempotencyKey,
        );
        if (existingCommand) {
          if (existingCommand.commandType !== "surrender") throw new LudoIdempotencyConflictError();
          return snapshot(true);
        }

        const playerRows = state.players.filter((p) => p.matchId === matchId);
        const seat = playerRows.find((p) => p.subject === subject)?.seat;
        if (seat === undefined) throw new LudoForbiddenSeatError();
        if (row.status === "waiting") throw new LudoWrongPhaseError("The match has not started");
        if (row.status !== "active") return snapshot(true);

        const now = new Date().toISOString();
        if (row.friendTableId) {
          detectAbsence(row, playerRows, now);
          const p = presence(row);
          if (
            !p.placed.includes(seat) &&
            !p.away.includes(seat) &&
            !playerRows.some((s) => s.seat === seat && s.isBot)
          )
            changeSeats(row, [...p.away, seat], now);
        } else {
          applyLazyUpdates(state, row, playerRows, now, dependencies.diceSource);
          forfeitSeat(state, row, playerRows, seat, now);
        }
        state.commands.push({
          matchId,
          environment,
          idempotencyKey,
          commandType: "surrender",
          resultSummary: { seat },
          createdAt: now,
        });
        return snapshot(false);
      },
      ludoMatchScope(matchId),
    ),
  );
  await settleCoinStakeMatch(store, environment, result.matchState, dependencies);
  await publishMatchView(store, environment, result.matchState, dependencies, result.recentEvents);
  return { matchState: result.matchState, idempotent: result.idempotent };
}

/**
 * Records `seat`'s surrender in the caller's open transaction. A no-op for a
 * match that is over, or a seat that already placed or already forfeited.
 * The seat's miss count is pinned at the forfeit threshold so the timeout
 * path and the lobby's resume list treat it as gone. A free match left with
 * only server bots is abandoned instead of playing on with nobody watching.
 */
function forfeitSeat(
  state: LudoState,
  row: LudoMatchRow,
  playerRows: readonly LudoPlayerRow[],
  seat: number,
  nowIso: string,
): void {
  if (row.status !== "active") return;
  const sorted = [...playerRows].sort((a, b) => a.seat - b.seat);
  const matchState = reconstructEngineState(row, sorted, state.events);
  const { forfeited, surrendered } = seatExits(state.events, row.matchId);
  if (matchState.winnerOrder.includes(seat) || forfeited.has(seat)) return;
  forfeited.add(seat);
  surrendered.add(seat);
  const next = applySurrenderRules(matchState, surrendered, forfeited);

  const events: LudoReplayEvent[] = [{ type: "seatForfeited", seat, reason: "surrender" }];
  const onlyBotsLeft =
    next.phase !== "finished" &&
    sorted.every(
      (p) =>
        forfeited.has(p.seat) || next.winnerOrder.includes(p.seat) || isServerBotSubject(p.subject),
    );
  if (next.phase === "finished") {
    events.push({ type: "matchFinished", winnerOrder: next.winnerOrder });
  } else if (onlyBotsLeft) {
    events.push({ type: "matchAbandoned" });
  }
  appendEvents(state, row, events, nowIso);

  const turnSeat = next.players[next.currentPlayerIndex].seat;
  const turnChanged = turnSeat !== row.currentTurnSeat;
  row.phase = onlyBotsLeft ? "finished" : ENGINE_PHASE_TO_WIRE[next.phase];
  row.currentTurnSeat = turnSeat;
  row.sixStreak = next.consecutiveSixes;
  if (onlyBotsLeft) row.status = "abandoned";
  else if (next.phase === "finished") row.status = "finished";
  if (row.friendTableId || row.status !== "active") row.turnDeadlineAt = null;
  else if (turnChanged) row.turnDeadlineAt = computeTurnDeadline(nowIso);
  row.revision += 1;
  row.updatedAt = nowIso;

  const seatRow = sorted.find((p) => p.seat === seat);
  if (seatRow) seatRow.missCount = LUDO_FORFEIT_MISS_THRESHOLD;
}
