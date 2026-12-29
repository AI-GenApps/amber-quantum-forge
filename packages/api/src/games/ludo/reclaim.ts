import { isServerBotSubject } from "./bot-mover";
import { coinTierOfMatch } from "./coin-forfeit";
import type { LudoEnvironment } from "./contracts";
import {
  LudoForbiddenSeatError,
  LudoIdempotencyConflictError,
  LudoMatchNotFoundError,
  LudoWrongPhaseError,
} from "./errors";
import { detectAbsence, returnSeat } from "./friend-pause";
import { publicStateFor, publishMatchView, recentEventsFrom, seatExits } from "./match-view";
import type { LudoCommandResult, LudoServiceDependencies } from "./service-types";
import {
  type LudoMatchRow,
  type LudoPlayerRow,
  type LudoState,
  type LudoStore,
  ludoMatchScope,
  retryOnMatchConflict,
} from "./store";
import { computeTurnDeadline } from "./timeout";

export function canReclaim(
  state: LudoState,
  row: LudoMatchRow,
  player: LudoPlayerRow,
  winnerOrder: readonly number[],
): boolean {
  return (
    !winnerOrder.includes(player.seat) &&
    row.status === "active" &&
    (row.matchOrigin === "matchmaking" || (row.matchOrigin === "room" && !!row.friendTableId)) &&
    (player.isBot || !!row.friendPause?.away.includes(player.seat)) &&
    !!player.subject &&
    !isServerBotSubject(player.subject) &&
    coinTierOfMatch(state, row.matchId) === null &&
    !seatExits(state.events, row.matchId).forfeited.has(player.seat)
  );
}

export function restoreHuman(player: LudoPlayerRow) {
  player.isBot = false;
  player.botDifficulty = null;
  player.missCount = 0;
}

export async function reclaimSeat(
  store: LudoStore,
  environment: LudoEnvironment,
  subject: string,
  matchId: string,
  idempotencyKey: string,
  dependencies: LudoServiceDependencies,
): Promise<LudoCommandResult> {
  const result = await retryOnMatchConflict(() =>
    store.transact(
      environment,
      async (state) => {
        const row = state.matches.find((m) => m.matchId === matchId);
        if (!row) throw new LudoMatchNotFoundError(matchId);
        const player = state.players.find((p) => p.matchId === matchId && p.subject === subject);
        if (!player || isServerBotSubject(subject)) throw new LudoForbiddenSeatError();
        const existing = state.commands.find(
          (c) => c.matchId === matchId && c.idempotencyKey === idempotencyKey,
        );
        if (existing) {
          const summary = existing.resultSummary;
          if (
            existing.commandType !== "reclaim_seat" ||
            !summary ||
            typeof summary !== "object" ||
            !("seat" in summary) ||
            summary.seat !== player.seat
          )
            throw new LudoIdempotencyConflictError();
          return { matchState: publicStateFor(state, row), idempotent: true };
        }
        if (row.status !== "active") throw new LudoWrongPhaseError("The match is not active");
        const now = new Date().toISOString();
        detectAbsence(
          row,
          state.players.filter((p) => p.matchId === matchId),
          now,
        );
        const matchState = publicStateFor(state, row);
        if (!canReclaim(state, row, player, matchState.winnerOrder))
          throw new LudoWrongPhaseError("Your seat is not available to reclaim");
        restoreHuman(player);
        if (row.friendTableId) returnSeat(row, player.seat, now);
        else {
          if (row.currentTurnSeat === player.seat) {
            row.turnDeadlineAt = computeTurnDeadline(now);
            row.updatedAt = now;
          }
          row.revision++;
        }
        state.commands.push({
          matchId,
          environment,
          idempotencyKey,
          commandType: "reclaim_seat",
          resultSummary: { seat: player.seat },
          createdAt: now,
        });
        return {
          matchState: publicStateFor(state, row),
          idempotent: false,
          recentEvents: recentEventsFrom(state, matchId),
        };
      },
      ludoMatchScope(matchId),
    ),
  );
  if (!result.idempotent)
    await publishMatchView(
      store,
      environment,
      result.matchState,
      dependencies,
      result.recentEvents,
    );
  return { matchState: result.matchState, idempotent: result.idempotent };
}
