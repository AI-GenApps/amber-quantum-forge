/// Ludo's adapter for the shared match service (epic 33): the idempotent "something may be due"
/// entry point the relay timer, the deadline cron sweep and lazy reads all call, plus the seat
/// check behind relay tokens. Ludo keeps its own tables; the adapter only routes a deadline to
/// the existing lazy-update code and reports the next one.
///
/// A deadline's subject id is `<environment>:<id>` (`deadlines.ts`) because the deadline table
/// is shared by every Ludo environment.
import type { AdvanceResult, DeadlineRef } from "@repo/match-core";
import { GAME_ENVIRONMENTS } from "../contracts";
import type { MatchGameAdapter, RelayAccess } from "../match/advance-registry";
import { ludoBotFillDecision } from "./bot-fill-policy";
import { coinTierOfMatch } from "./coin-forfeit";
import type { LudoEnvironment } from "./contracts";
import {
  LUDO_GAME_ID,
  ludoDeadlineRef,
  matchDeadline,
  parseLudoDeadlineId,
  roomDeadline,
  ticketDeadline,
} from "./deadlines";
import { expireTicket, sweepMatchmakingNow } from "./matchmaking-service";
import { expireRoom } from "./room-service";
import { seatPublicId } from "./seat-identity";
import type { LudoServiceDependencies } from "./service-types";
import { type LudoStore, ludoMatchScope, ludoRoomScope, ludoTicketScope } from "./store";
import { advanceMatch } from "./sweep";

/** When a due ticket could not be bot-filled this time (another sweep held the lock), try again soon. */
const TICKET_RETRY_MS = 5_000;

export interface LudoMatchAdapterOptions {
  store: LudoStore;
  /** Fan-out and economy dependencies shared with the routes (match view publisher, economy store). */
  dependencies: LudoServiceDependencies;
}

/** The match's next deadline from its stored row (`null` when it needs none). */
async function nextMatchDeadline(
  store: LudoStore,
  environment: LudoEnvironment,
  matchId: string,
): Promise<DeadlineRef | null> {
  return store.read(
    environment,
    async (state) => {
      const row = state.matches.find((m) => m.matchId === matchId);
      return row
        ? matchDeadline(environment, state, row, coinTierOfMatch(state, matchId) !== null)
        : null;
    },
    ludoMatchScope(matchId),
  );
}

async function advanceTicket(
  options: LudoMatchAdapterOptions,
  environment: LudoEnvironment,
  ticketId: string,
  nowMs: number,
): Promise<AdvanceResult> {
  const { store, dependencies } = options;
  const readTicket = () =>
    store.read(
      environment,
      async (state) => state.matchmakingTickets.find((t) => t.ticketId === ticketId) ?? null,
      ludoTicketScope([ticketId]),
    );
  let row = await readTicket();
  if (!row || row.status !== "searching") return { next: null };
  if (Date.parse(row.expiresAt) <= nowMs) {
    const expired = await expireTicket(store, environment, ticketId, nowMs);
    // A sweep holding the matchmaking lock leaves the row `searching`: keep a short retry
    // deadline rather than dropping the work.
    if (expired && expired.status === "searching") {
      return {
        next: ludoDeadlineRef(environment, "ticket", ticketId, nowMs + TICKET_RETRY_MS, 0),
      };
    }
    return { next: null };
  }
  if (row.coinTier === null && ludoBotFillDecision(row, nowMs).fill) {
    // The sweep takes the shared matchmaking lock and fills (or pairs) the ticket's group.
    await sweepMatchmakingNow(
      store,
      environment,
      { mode: row.mode, seatTarget: row.seatTarget, coinTier: null },
      dependencies,
    );
    row = await readTicket();
    if (!row || row.status !== "searching") return { next: null };
    const due = ticketDeadline(environment, row);
    // Still searching although due: retry shortly rather than hot-looping on a past deadline.
    if (due && Date.parse(due.dueAt) <= nowMs) {
      return {
        next: ludoDeadlineRef(
          environment,
          "ticket",
          ticketId,
          Math.min(nowMs + TICKET_RETRY_MS, Date.parse(row.expiresAt)),
          due.version,
        ),
      };
    }
    return { next: due };
  }
  return { next: ticketDeadline(environment, row) };
}

async function advanceRoom(
  options: LudoMatchAdapterOptions,
  environment: LudoEnvironment,
  roomCode: string,
  nowMs: number,
): Promise<AdvanceResult> {
  const { store } = options;
  if (await expireRoom(store, environment, roomCode, nowMs)) return { next: null };
  const room = await store.read(
    environment,
    async (state) => state.rooms.find((r) => r.roomCode === roomCode) ?? null,
    ludoRoomScope([roomCode]),
  );
  return { next: room ? roomDeadline(environment, room) : null };
}

/**
 * Builds the adapter the advance endpoint and the deadline sweep call. Advancing is idempotent:
 * a deadline that fires early or twice finds nothing due and only reports the next one.
 */
export function createLudoMatchAdapter(options: LudoMatchAdapterOptions): MatchGameAdapter {
  const { store, dependencies } = options;
  return {
    gameId: LUDO_GAME_ID,
    async advance(key, nowIso): Promise<AdvanceResult> {
      const parsed = parseLudoDeadlineId(key.id);
      // Not a deadline this adapter wrote: nothing to do, and no deadline to keep.
      if (!parsed) return { next: null };
      const { environment, id } = parsed;
      const nowMs = Date.parse(nowIso);
      switch (key.kind) {
        case "match": {
          const outcome = await advanceMatch(store, environment, id, dependencies, nowIso);
          return {
            next: await nextMatchDeadline(store, environment, id),
            subjectKind: outcome.subjectKind,
          };
        }
        case "ticket":
          return advanceTicket(options, environment, id, nowMs);
        case "room":
          return advanceRoom(options, environment, id, nowMs);
      }
    },
    /**
     * The relay token's identity of the caller: the opaque seat id of their seat, never their
     * uid. The route knows no environment, so each is tried (match ids are UUIDs).
     */
    async authorizeRelay(subject, matchId): Promise<RelayAccess | null> {
      for (const environment of GAME_ENVIRONMENTS) {
        const seat = await store.read(
          environment,
          async (state) => {
            if (!state.matches.some((m) => m.matchId === matchId)) return null;
            return state.players.find((p) => p.matchId === matchId && p.subject === subject);
          },
          ludoMatchScope(matchId),
        );
        if (seat) return { sub: seatPublicId(matchId, seat.seat), seat: seat.seat };
      }
      return null;
    },
  };
}
