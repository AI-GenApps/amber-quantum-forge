import type { LudoEnvironment, LudoMode } from "./contracts";
import type { LudoCoinTableTier } from "./economy-config";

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
  connectedAt: string | null;
  missCount: number;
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

export interface LudoState {
  schemaVersion: typeof LUDO_STATE_SCHEMA_VERSION;
  matches: LudoMatchRow[];
  players: LudoPlayerRow[];
  events: LudoEventRow[];
  commands: LudoCommandRow[];
  matchmakingTickets: LudoMatchmakingTicketRow[];
  rooms: LudoRoomRow[];
  /** Optional so states built before the debug tooling existed stay valid;
   * readers use `state.debugDice ?? []`. Always absent/empty in production. */
  debugDice?: LudoDebugDiceRow[];
}

/** Outcome of `LudoStore.tryWithLock`: `acquired: false` means another
 * holder had the lock and `operation` never ran. */
export type LudoLockResult<T> = { acquired: true; value: T } | { acquired: false };

/**
 * Narrows what a `read`/`transact` loads. `ludo_events` and `ludo_commands`
 * grow without bound (every roll and move of every match ever played), so a
 * whole-environment load costs megabytes per request (ludo-e2e r4: ~5 MB
 * and 18k events in debug). With a scope, `events`, `commands` and
 * `debugDice` hold only the rows of `matchIds` (an empty list loads none);
 * `matches`, `players`, `matchmakingTickets` and `rooms` are always loaded
 * in full.
 *
 * Contract for the operation: it may read and append events/commands only
 * for the scoped matches (or for a match it creates itself). It must never
 * search `events`/`commands` across matches, since out-of-scope rows are
 * simply absent. Omit the scope for any such operation.
 */
export interface LudoStateScope {
  readonly matchIds: readonly string[];
}

/** Scope for operations that touch no match's events or commands (tickets, rooms, rosters). */
export const LUDO_NO_MATCH_SCOPE: LudoStateScope = { matchIds: [] };

/** Scope for operations confined to one match. */
export function ludoMatchScope(matchId: string): LudoStateScope {
  return { matchIds: [matchId] };
}

export interface LudoStore {
  read<T>(
    environment: LudoEnvironment,
    operation: (state: LudoState) => Promise<T>,
    scope?: LudoStateScope,
  ): Promise<T>;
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
