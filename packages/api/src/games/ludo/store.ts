import type { DeadlineKey, DeadlineRef, MatchTelemetryEvent } from "@repo/match-core";
import type { LudoEnvironment, LudoMode } from "./contracts";
import type { LudoCoinTableTier } from "./economy-config";
import type { FriendPause } from "./friend-pause";
import type { Lookup, Table } from "./friends-table-store";

export const LUDO_STORE_APP_ID = "ludo" as const;
export const LUDO_STATE_SCHEMA_VERSION = 1 as const;

/** Storage-row shape for `ludo_matches`; distinct from the wire-level `LudoMatchState`. */
export interface LudoMatchRow {
  matchId: string;
  environment: LudoEnvironment;
  mode: LudoMode;
  status: string;
  seatCount: number;
  rulesVersion: string;
  currentTurnSeat: number;
  phase: string;
  sixStreak: number;
  turnDeadlineAt: string | null;
  revision: number;
  friendTableId?: string;
  friendPause?: FriendPause | null;
  matchOrigin: "matchmaking" | "room" | "direct";
  createdAt: string;
  updatedAt: string;
}

export interface LudoPlayerRow {
  matchId: string;
  environment: LudoEnvironment;
  seat: number;
  subject: string | null;
  isBot: boolean;
  botDifficulty: string | null;
  displayNameCache: string | null;
  /** Human-like persona of the seat (`bot-policy.md`), set for human and bot seats alike so a seat's shape never reveals a bot; may be `null` on rows written before personas covered humans. */
  persona?: LudoSeatPersona | null;
  connectedAt: string | null;
  missCount: number;
}

/** What a bot seat shows to the other players: a name and an avatar id from Ludo's own set. */
export interface LudoSeatPersona {
  name: string;
  avatarId: string;
}

export interface LudoEventRow {
  matchId: string;
  environment: LudoEnvironment;
  sequence: number;
  eventType: string;
  payload: unknown;
  createdAt: string;
}

export interface LudoCommandRow {
  matchId: string;
  environment: LudoEnvironment;
  idempotencyKey: string;
  commandType: string;
  resultSummary: unknown;
  createdAt: string;
}

export interface LudoMatchmakingTicketRow {
  ticketId: string;
  environment: LudoEnvironment;
  subject: string;
  mode: LudoMode;
  seatTarget: number;
  status: "searching" | "matched" | "cancelled" | "expired";
  matchedMatchId: string | null;
  coinTier: LudoCoinTableTier | null;
  createdAt: string;
  expiresAt: string;
}

export interface LudoRoomRow {
  roomCode: string;
  environment: LudoEnvironment;
  ownerSubject: string;
  mode: LudoMode;
  seatTarget: number;
  matchId: string | null;
  coinTier: LudoCoinTableTier | null;
  /**
   * The owner's own profile name, sanitized (`sanitizeProfileName`). A private room is the one
   * place where players see each other's own names (no bot can sit there); `null` when the
   * owner sent none, and the seat then gets a generated persona like any other.
   */
  ownerProfileName?: string | null;
  createdAt: string;
  expiresAt: string;
}

/**
 * DEBUG/STAGING-ONLY scripted dice queue for one match (see
 * `debug-dice.ts`). Never loaded or written for `"production"`.
 */
export interface LudoDebugDiceRow {
  matchId: string;
  environment: LudoEnvironment;
  /** FIFO die values (each `1..6`) the next `roll_dice` commands consume. */
  values: number[];
  updatedAt: string;
}

/** A deadline write a transaction asks the store to make atomically with its own commit. */
export type LudoDeadlineOp = { op: "upsert"; ref: DeadlineRef } | { op: "clear"; key: DeadlineKey };

/**
 * Side effects an operation wants committed with its transaction. Stores run them after the
 * operation succeeds and inside the same transaction, then drop them from the persisted state:
 * a rolled-back operation leaves no deadline or telemetry behind. Deadlines and the lifecycle
 * telemetry are derived from the row changes by the store (`side-effects.ts`); an operation
 * only queues what the rows cannot show (for example how long a bot-filled ticket waited).
 */
export interface LudoOutbox {
  deadlines: LudoDeadlineOp[];
  telemetry: MatchTelemetryEvent[];
}

export interface LudoState {
  schemaVersion: typeof LUDO_STATE_SCHEMA_VERSION;
  matches: LudoMatchRow[];
  players: LudoPlayerRow[];
  events: LudoEventRow[];
  commands: LudoCommandRow[];
  matchmakingTickets: LudoMatchmakingTicketRow[];
  rooms: LudoRoomRow[];
  friendTables?: Table[];
  /** Optional so states built before the debug tooling existed stay valid;
   * readers use `state.debugDice ?? []`. Always absent/empty in production. */
  debugDice?: LudoDebugDiceRow[];
  /** Present only while an operation runs; see `LudoOutbox`. Never persisted. */
  outbox?: LudoOutbox;
}

/** Queues a telemetry event to be recorded with the operation's transaction. */
export function queueTelemetry(state: LudoState, event: MatchTelemetryEvent): void {
  state.outbox = state.outbox ?? { deadlines: [], telemetry: [] };
  state.outbox.telemetry.push(event);
}

/** Outcome of `LudoStore.tryWithLock`: `acquired: false` means another
 * holder had the lock and `operation` never ran. */
export type LudoLockResult<T> = { acquired: true; value: T } | { acquired: false };

/**
 * Narrows what a `read`/`transact` loads. `ludo_events` and `ludo_commands`
 * grow without bound (every roll and move of every match ever played), so a
 * whole-environment load costs megabytes per request (ludo-e2e r4: ~5 MB
 * and 18k events in debug). With a scope, `events`, `commands` and
 * `debugDice` hold only the rows of `matchIds` (an empty list loads none),
 * plus any command whose idempotency key is in `commandKeys` (whatever its
 * match). `matches`, `players`, `matchmakingTickets` and `rooms` are loaded
 * in full unless `matchRowsOnly` is set: then `matches` and `players` hold
 * only the scoped matches' rows, `matchmakingTickets` only tickets matched
 * into them and `rooms` only rooms bound to them (`ludo_matches` and
 * `ludo_players` also grow with every match ever played).
 *
 * Contract for the operation: it may read and append events/commands only
 * for the scoped matches (or for a match it creates itself). It must never
 * search `events`/`commands` across matches, since out-of-scope rows are
 * simply absent. Omit the scope for any such operation. With
 * `matchRowsOnly` it must also never look at another match's row, roster,
 * ticket or room.
 */
export interface LudoStateScope {
  readonly friends?: Lookup;
  readonly matchIds: readonly string[];
  /** Commands to load by idempotency key, from any match. */
  readonly commandKeys?: readonly string[];
  /** Load only the scoped matches' match/player/ticket/room rows. */
  readonly matchRowsOnly?: boolean;
  /**
   * Load no `matchmakingTickets` or `debugDice` rows at all, and `rooms` only
   * by `roomCodes`/`roomOwners` below (never by match). For operations that
   * only touch matches, rosters, events and commands (`joinMatch`,
   * `createMatch`) or rooms looked up by code/owner: each skipped table is a
   * query (two of them unindexed scans) per transaction. The operation must
   * not read or write the skipped rows.
   */
  readonly matchTablesOnly?: boolean;
  /** Rooms to load by code, in addition to whatever the rest of the scope loads. */
  readonly roomCodes?: readonly string[];
  /** Rooms to load by owner, in addition to whatever the rest of the scope loads. */
  readonly roomOwners?: readonly string[];
  /**
   * With `matchRowsOnly`: also load the match and player rows (only those,
   * never their events, commands, tickets or rooms) of every match whose
   * status is in `statuses` and in which `subject` holds a seat. Resolved by
   * the store through the `ludo_players` subject index, so "my live matches"
   * never loads the environment. Read-only use (`GET .../matches/active`).
   */
  readonly seatedIn?: { readonly subject: string; readonly statuses: readonly string[] };
  /**
   * Match ids `seatedIn` resolved to, set by the store itself (never by a
   * caller): their match and player rows are in scope, nothing else of them.
   */
  readonly seatedMatchIds?: readonly string[];
  /** Load the matchmaking tickets with these ids (any status), in addition to the rest of the scope. */
  readonly ticketIds?: readonly string[];
  /**
   * Load the `searching` tickets owned by these subjects (never their finished history, which
   * grows without bound; the partial unique index on `(environment, subject)` where
   * `status = 'searching'` serves this lookup).
   */
  readonly searchingTicketSubjects?: readonly string[];
  /** Load every `searching` ticket of the environment (and nothing else of the ticket table). */
  readonly searchingTickets?: boolean;
}

/** Scope for operations that touch no match's events or commands (tickets, rooms, rosters). */
export const LUDO_NO_MATCH_SCOPE: LudoStateScope = { matchIds: [] };

/** Scope for operations confined to one match: its own rows only. */
export function ludoMatchScope(matchId: string): LudoStateScope {
  return { matchIds: [matchId], matchRowsOnly: true };
}

/**
 * Scope for ticket operations: the named tickets and the `searching` tickets of the named
 * subjects, and no match, roster, room, event or command row. Creating, polling and cancelling a ticket never
 * needs more, so none of them loads the environment.
 */
export function ludoTicketScope(
  ticketIds: readonly string[],
  searchingTicketSubjects: readonly string[] = [],
): LudoStateScope {
  return {
    matchIds: [],
    matchRowsOnly: true,
    matchTablesOnly: true,
    ticketIds,
    searchingTicketSubjects,
  };
}

/** Scope for the matchmaking sweep: only the `searching` tickets. */
export const LUDO_SEARCHING_TICKETS_SCOPE: LudoStateScope = {
  matchIds: [],
  matchRowsOnly: true,
  matchTablesOnly: true,
  searchingTickets: true,
};

/** Scope for room operations: only the named rooms (by code and/or owner), no other row. */
export function ludoRoomScope(
  roomCodes: readonly string[],
  roomOwners: readonly string[] = [],
): LudoStateScope {
  return { matchIds: [], matchRowsOnly: true, matchTablesOnly: true, roomCodes, roomOwners };
}

/** Scope for roster changes of one match (`joinMatch`): its match, players, events and commands. */
export function ludoMatchRosterScope(matchId: string): LudoStateScope {
  return { matchIds: [matchId], matchRowsOnly: true, matchTablesOnly: true };
}

/** Scope for "the caller's live matches": the match and player rows of every
 * match in one of `statuses` where `subject` holds a seat, and nothing else. */
export function ludoSeatedMatchesScope(
  subject: string,
  statuses: readonly string[],
): LudoStateScope {
  return {
    matchIds: [],
    matchRowsOnly: true,
    matchTablesOnly: true,
    seatedIn: { subject, statuses },
  };
}

/** Match ids a `seatedIn` scope covers in `state` (the in-memory resolution of
 * what `DrizzleLudoStore` asks the `ludo_players` subject index for). */
export function seatedMatchIdsIn(
  state: Pick<LudoState, "matches" | "players">,
  seatedIn: NonNullable<LudoStateScope["seatedIn"]>,
): string[] {
  const statuses = new Set(seatedIn.statuses);
  const live = new Set(state.matches.filter((m) => statuses.has(m.status)).map((m) => m.matchId));
  const ids = state.players
    .filter((p) => p.subject === seatedIn.subject && live.has(p.matchId))
    .map((p) => p.matchId);
  return Array.from(new Set(ids));
}

/** Whether a match or player row of `matchId` is visible under `scope`
 * (the scoped matches plus any `seatedMatchIds`). */
export function isMatchRowInScope(
  scope: LudoStateScope | undefined,
  matchId: string | null,
): boolean {
  if (!scope?.matchRowsOnly) return true;
  if (matchId === null) return false;
  return scope.matchIds.includes(matchId) || (scope.seatedMatchIds ?? []).includes(matchId);
}

/** Like `isMatchRowInScope`, but for rows hanging off a match (tickets,
 * rooms): `seatedMatchIds` never brings those in. */
function isMatchChildRowInScope(
  scope: LudoStateScope | undefined,
  matchId: string | null,
): boolean {
  if (!scope?.matchRowsOnly) return true;
  return matchId !== null && scope.matchIds.includes(matchId);
}

/** Whether a matchmaking ticket is visible under `scope`. */
export function isTicketInScope(
  scope: LudoStateScope | undefined,
  ticket: { ticketId: string; subject: string; status: string; matchedMatchId: string | null },
): boolean {
  if (!scope) return true;
  if ((scope.ticketIds ?? []).includes(ticket.ticketId)) return true;
  if (
    ticket.status === "searching" &&
    (scope.searchingTicketSubjects ?? []).includes(ticket.subject)
  )
    return true;
  if (scope.searchingTickets === true && ticket.status === "searching") return true;
  return !scope.matchTablesOnly && isMatchChildRowInScope(scope, ticket.matchedMatchId);
}

/** Whether a room is visible under `scope`. */
export function isRoomInScope(
  scope: LudoStateScope | undefined,
  room: { roomCode: string; ownerSubject: string; matchId: string | null },
): boolean {
  if (!scope) return true;
  if ((scope.roomCodes ?? []).includes(room.roomCode)) return true;
  if ((scope.roomOwners ?? []).includes(room.ownerSubject)) return true;
  return !scope.matchTablesOnly && isMatchChildRowInScope(scope, room.matchId);
}

/** Whether a debug-dice row is visible under `scope`. */
export function isDebugDiceInScope(
  scope: LudoStateScope | undefined,
  row: { matchId: string },
): boolean {
  if (!scope) return true;
  return !scope.matchTablesOnly && scope.matchIds.includes(row.matchId);
}

/** Whether a command row is visible under `scope`. */
export function isCommandInScope(
  scope: LudoStateScope | undefined,
  command: { matchId: string; idempotencyKey: string },
): boolean {
  if (!scope) return true;
  return (
    scope.matchIds.includes(command.matchId) ||
    (scope.commandKeys ?? []).includes(command.idempotencyKey)
  );
}

export interface LudoStore {
  takeTableAttempt?(environment: LudoEnvironment, subject: string): Promise<boolean>;
  read<T>(
    environment: LudoEnvironment,
    operation: (state: LudoState) => Promise<T>,
    scope?: LudoStateScope,
  ): Promise<T>;
  /**
   * Runs `operation` on a working copy of the state and persists what it changed. A store that
   * detects a concurrent transition on a ticket row (a sweep matched it while this operation
   * cancelled it) keeps the stored row and adopts it into the working row IN PLACE, so a caller
   * that returns the row reference and reads it after `transact` resolves reports the stored truth.
   */
  transact<T>(
    environment: LudoEnvironment,
    operation: (state: LudoState) => Promise<T>,
    scope?: LudoStateScope,
  ): Promise<T>;
  /**
   * Runs `operation` only if no other caller (in any server instance)
   * holds the named lock for `environment`; otherwise returns
   * `{ acquired: false }` immediately without waiting. The lock is
   * released when `operation` settles. Used to keep matchmaking sweeps
   * (Cron and request-triggered) from running concurrently, since two
   * overlapping sweeps can form two matches from the same tickets.
   */
  tryWithLock<T>(
    environment: LudoEnvironment,
    name: string,
    operation: () => Promise<T>,
  ): Promise<LudoLockResult<T>>;
}

export function emptyLudoState(): LudoState {
  return {
    schemaVersion: LUDO_STATE_SCHEMA_VERSION,
    matches: [],
    players: [],
    events: [],
    commands: [],
    matchmakingTickets: [],
    rooms: [],
  };
}

export function cloneLudoState(state: LudoState): LudoState {
  return JSON.parse(JSON.stringify(state)) as LudoState;
}

export class LudoStorageError extends Error {
  readonly code: string;

  constructor(message: string, code = "ludo_storage_unavailable") {
    super(message);
    this.code = code;
  }
}

export class UnavailableLudoStore implements LudoStore {
  async read<T>(): Promise<T> {
    throw new LudoStorageError("No Ludo database is configured");
  }

  async transact<T>(): Promise<T> {
    throw new LudoStorageError("No Ludo database is configured");
  }

  async tryWithLock<T>(): Promise<LudoLockResult<T>> {
    throw new LudoStorageError("No Ludo database is configured");
  }
}

/**
 * Re-runs `operation` (a whole `transact`) when it loses a match-row
 * revision race (`ludo_match_conflict`). The loser rolled back without
 * writing anything, so re-running it against the winner's committed state
 * is safe: a duplicate command then sees its own idempotency key or the new
 * turn/phase, instead of surfacing an opaque 503. Bounded, since a match
 * only ever has a handful of concurrent writers.
 */
export async function retryOnMatchConflict<T>(
  operation: () => Promise<T>,
  maxAttempts = 3,
): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await operation();
    } catch (cause) {
      const conflict = cause instanceof LudoStorageError && cause.code === "ludo_match_conflict";
      if (!conflict || attempt >= maxAttempts) throw cause;
    }
  }
}
