/// Ludo's due moments for the match service (`match_deadlines`): when a match next needs the
/// server (a bot's turn, a human's turn timeout), when a free ticket may be bot-filled or
/// expires, and when an unfilled private room expires. Pure functions of the stored rows, so
/// the stores can derive them from any change (`side-effects.ts`) and the advance handler can
/// recompute them after acting.
import type { DeadlineKey, DeadlineRef } from "@repo/match-core";
import { GAME_ENVIRONMENTS } from "../contracts";
import { ludoBotFillReadyAtMs } from "./bot-fill-policy";
import { botThinkMs, isBotSeat } from "./bot-mover";
import type { LudoEnvironment } from "./contracts";
import type { LudoMatchmakingTicketRow, LudoMatchRow, LudoRoomRow, LudoState } from "./store";
import { LUDO_FORFEIT_MISS_THRESHOLD } from "./timeout";

export const LUDO_GAME_ID = "ludo";

/**
 * Ludo has one database per environment but the deadline table is shared, so the environment
 * is part of the subject id: `<environment>:<match id | ticket id | room code>`.
 */
export function ludoDeadlineId(environment: LudoEnvironment, id: string): string {
  return `${environment}:${id}`;
}

export function parseLudoDeadlineId(
  value: string,
): { environment: LudoEnvironment; id: string } | null {
  const split = value.indexOf(":");
  if (split <= 0 || split === value.length - 1) return null;
  const environment = value.slice(0, split);
  const found = GAME_ENVIRONMENTS.find((candidate) => candidate === environment);
  return found ? { environment: found, id: value.slice(split + 1) } : null;
}

export function ludoDeadlineKey(
  environment: LudoEnvironment,
  kind: DeadlineKey["kind"],
  id: string,
): DeadlineKey {
  return { gameId: LUDO_GAME_ID, kind, id: ludoDeadlineId(environment, id) };
}

/** A deadline reference for `id` (the one place its `<environment>:<id>` subject id is built). */
export function ludoDeadlineRef(
  environment: LudoEnvironment,
  kind: DeadlineKey["kind"],
  id: string,
  dueMs: number,
  version: number,
): DeadlineRef {
  return {
    ...ludoDeadlineKey(environment, kind, id),
    dueAt: new Date(dueMs).toISOString(),
    version,
  };
}

/**
 * The next moment `row` needs the server, or `null` when it needs nothing (not active, or no
 * turn clock running). A bot's turn is due after its think delay; a human's turn at its
 * deadline, or at once when it is a forfeited coin-table seat whose turns are skipped.
 * The deadline version is the row revision, which grows with every change of the row.
 *
 * `coinTable` is passed in by the caller (`coinTierOfMatch(state, matchId) !== null`), because
 * only a state loaded with the match's commands, tickets and rooms can tell. A scope that omits
 * them (the roster scope of joins and takeovers) reads a coin match as free play, which only
 * delays the due-at-once forfeited seat to its `turnDeadlineAt`; lazy reads and the cron still
 * catch it.
 */
export function matchDeadline(
  environment: LudoEnvironment,
  state: Pick<LudoState, "players">,
  row: LudoMatchRow,
  coinTable: boolean,
): DeadlineRef | null {
  if (row.friendPause?.away.length || row.status !== "active") return null;
  const players = state.players.filter((p) => p.matchId === row.matchId);
  const updatedMs = Date.parse(row.updatedAt);
  let dueMs: number | null = null;
  if (isBotSeat(players, row.currentTurnSeat)) {
    dueMs = updatedMs + botThinkMs(row, row.currentTurnSeat);
  } else {
    const seat = players.find((p) => p.seat === row.currentTurnSeat);
    const forfeitedCoinSeat =
      seat !== undefined && seat.missCount >= LUDO_FORFEIT_MISS_THRESHOLD && coinTable;
    if (forfeitedCoinSeat) dueMs = updatedMs;
    else if (row.turnDeadlineAt !== null) dueMs = Date.parse(row.turnDeadlineAt);
  }
  if (dueMs === null || !Number.isFinite(dueMs)) return null;
  return ludoDeadlineRef(environment, "match", row.matchId, dueMs, row.revision);
}

/**
 * A `searching` ticket's next due moment: the earlier of its bot-fill time (free tickets only)
 * and its expiry. Any other status needs none.
 */
export function ticketDeadline(
  environment: LudoEnvironment,
  ticket: LudoMatchmakingTicketRow,
): DeadlineRef | null {
  if (ticket.status !== "searching") return null;
  const expiresMs = Date.parse(ticket.expiresAt);
  const fillMs = ludoBotFillReadyAtMs(ticket);
  const dueMs = fillMs === null ? expiresMs : Math.min(fillMs, expiresMs);
  return ludoDeadlineRef(environment, "ticket", ticket.ticketId, dueMs, 0);
}

/** A room that is still unfilled falls due when it expires; a room with a match needs nothing. */
export function roomDeadline(environment: LudoEnvironment, room: LudoRoomRow): DeadlineRef | null {
  if (room.matchId !== null) return null;
  return ludoDeadlineRef(environment, "room", room.roomCode, Date.parse(room.expiresAt), 0);
}
