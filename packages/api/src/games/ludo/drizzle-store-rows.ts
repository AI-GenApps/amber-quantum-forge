/// Row mappers of `DrizzleLudoStore` (split out of `drizzle-store.ts` to keep it under the repo's
/// max-lines limit): database rows to the store's working-state shapes.
import type { LudoEnvironment } from "./contracts";
import {
  type LudoCommandRow,
  type LudoDebugDiceRow,
  type LudoEventRow,
  type LudoMatchmakingTicketRow,
  type LudoMatchRow,
  type LudoPlayerRow,
  type LudoRoomRow,
  type LudoSeatPersona,
  LudoStorageError,
} from "./store";

function iso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "string") return value;
  throw new LudoStorageError("Ludo row has an invalid timestamp");
}

function isoOrNull(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  return iso(value);
}

export function toDate(value: string): Date {
  return new Date(value);
}

export function toDateOrNull(value: string | null): Date | null {
  return value === null ? null : toDate(value);
}

export function rowToMatch(row: Record<string, unknown>): LudoMatchRow {
  return {
    matchId: row.matchId as string,
    environment: row.environment as LudoEnvironment,
    mode: row.mode as LudoMatchRow["mode"],
    status: row.status as string,
    seatCount: row.seatCount as number,
    rulesVersion: row.rulesVersion as string,
    currentTurnSeat: row.currentTurnSeat as number,
    phase: row.phase as string,
    sixStreak: row.sixStreak as number,
    turnDeadlineAt: isoOrNull(row.turnDeadlineAt),
    revision: row.revision as number,
    ...(typeof row.friendTableId === "string"
      ? {
          friendTableId: row.friendTableId,
          friendPause: row.friendPause as LudoMatchRow["friendPause"],
        }
      : {}),
    matchOrigin: row.matchOrigin as LudoMatchRow["matchOrigin"],
    createdAt: iso(row.createdAt),
    updatedAt: iso(row.updatedAt),
  };
}

export function rowToPlayer(row: Record<string, unknown>): LudoPlayerRow {
  return {
    matchId: row.matchId as string,
    environment: row.environment as LudoEnvironment,
    seat: row.seat as number,
    subject: (row.subject as string | null) ?? null,
    isBot: row.isBot as boolean,
    botDifficulty: (row.botDifficulty as string | null) ?? null,
    displayNameCache: (row.displayNameCache as string | null) ?? null,
    persona: personaFromJson(row.persona),
    connectedAt: isoOrNull(row.connectedAt),
    missCount: row.missCount as number,
  };
}

export function rowToEvent(row: Record<string, unknown>): LudoEventRow {
  return {
    matchId: row.matchId as string,
    environment: row.environment as LudoEnvironment,
    sequence: row.sequence as number,
    eventType: row.eventType as string,
    payload: row.payload,
    createdAt: iso(row.createdAt),
  };
}

export function rowToCommand(row: Record<string, unknown>): LudoCommandRow {
  return {
    matchId: row.matchId as string,
    environment: row.environment as LudoEnvironment,
    idempotencyKey: row.idempotencyKey as string,
    commandType: row.commandType as string,
    resultSummary: row.resultSummary,
    createdAt: iso(row.createdAt),
  };
}

export function rowToTicket(row: Record<string, unknown>): LudoMatchmakingTicketRow {
  return {
    ticketId: row.ticketId as string,
    environment: row.environment as LudoEnvironment,
    subject: row.subject as string,
    mode: row.mode as LudoMatchmakingTicketRow["mode"],
    seatTarget: row.seatTarget as number,
    status: row.status as LudoMatchmakingTicketRow["status"],
    matchedMatchId: (row.matchedMatchId as string | null) ?? null,
    coinTier: (row.coinTier as LudoMatchmakingTicketRow["coinTier"]) ?? null,
    createdAt: iso(row.createdAt),
    expiresAt: iso(row.expiresAt),
  };
}

export function rowToRoom(row: Record<string, unknown>): LudoRoomRow {
  return {
    roomCode: row.roomCode as string,
    environment: row.environment as LudoEnvironment,
    ownerSubject: row.ownerSubject as string,
    mode: row.mode as LudoRoomRow["mode"],
    seatTarget: row.seatTarget as number,
    matchId: (row.matchId as string | null) ?? null,
    coinTier: (row.coinTier as LudoRoomRow["coinTier"]) ?? null,
    ownerProfileName: (row.ownerProfileName as string | null) ?? null,
    createdAt: iso(row.createdAt),
    expiresAt: iso(row.expiresAt),
  };
}

export function rowToDebugDice(row: Record<string, unknown>): LudoDebugDiceRow {
  const values = Array.isArray(row.values)
    ? (row.values as unknown[]).filter(
        (v): v is number => typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 6,
      )
    : [];
  return {
    matchId: row.matchId as string,
    environment: row.environment as LudoEnvironment,
    values,
    updatedAt: iso(row.updatedAt),
  };
}

function personaFromJson(value: unknown): LudoSeatPersona | null {
  if (typeof value !== "object" || value === null) return null;
  const { name, avatarId } = value as Record<string, unknown>;
  return typeof name === "string" && typeof avatarId === "string" ? { name, avatarId } : null;
}
