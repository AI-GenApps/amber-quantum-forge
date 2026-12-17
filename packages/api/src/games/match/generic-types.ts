import type { BotPersona, GameId, MatchEndReason, QueueKey } from "@repo/match-core";

/// Records and the store port of the generic match tables (`match_tickets`, `match_sessions`,
/// `match_seats`, `match_events`, `match_commands`). Future games build on this instead of adding
/// tables; Ludo and Chess keep their own tables and only share the deadline and telemetry parts.

export type GenericTicketStatus = "searching" | "matched" | "cancelled" | "expired";

export interface GenericTicket {
  id: string;
  gameId: GameId;
  /** Firebase uid of the player. Server only. */
  subject: string;
  queueKey: QueueKey;
  rating: number;
  allowBots: boolean;
  rated: boolean;
  staked: boolean;
  status: GenericTicketStatus;
  matchId: string | null;
  createdAt: Date;
  expiresAt: Date;
}

export interface GenericSeat {
  seat: number;
  /** Firebase uid; `null` for a bot seat. Server only. */
  subject: string | null;
  /** Server only: clients never see this (bot-policy.md). */
  isBot: boolean;
  /** Persisted when the bot is seated; never recomputed from the seed. */
  persona: BotPersona | null;
  /** Opaque per-match id clients see instead of a uid. */
  publicId: string;
  /** Consecutive missed turn deadlines. */
  missedTurns: number;
  /** A bot is playing this human's seat after missed turns. */
  botTakeover: boolean;
}

type GenericSessionStatus = "active" | "finished" | "aborted";

export interface GenericSession<State = unknown> {
  gameId: GameId;
  matchId: string;
  queueKey: QueueKey;
  status: GenericSessionStatus;
  rated: boolean;
  staked: boolean;
  allowBots: boolean;
  turnSeat: number | null;
  /** Rises by one on every applied change. */
  version: number;
  state: State;
  winnerSeat: number | null;
  endReason: MatchEndReason | null;
  seats: GenericSeat[];
  createdAt: Date;
  updatedAt: Date;
  endedAt: Date | null;
}

export interface GenericEvent {
  seq: number;
  type: string;
  /** Seat that caused the event; `null` for system events. */
  seat: number | null;
  payload: unknown;
  createdAt: Date;
}

export interface NewGenericEvent {
  type: string;
  seat: number | null;
  payload: unknown;
}

/** Storage port. `transact` is one database transaction; every other call takes its `tx`. */
export interface GenericMatchStore<Tx> {
  transact<T>(fn: (tx: Tx) => Promise<T>): Promise<T>;

  /** `false` when the player already has a searching ticket (the partial unique index). */
  insertTicket(tx: Tx, ticket: GenericTicket): Promise<boolean>;
  findSearchingTicket(tx: Tx, gameId: GameId, subject: string): Promise<GenericTicket | null>;
  /** Locks the ticket row when `lock` is set. */
  getTicket(tx: Tx, id: string, lock: boolean): Promise<GenericTicket | null>;
  /**
   * Serialises matchmaking for a game until the transaction ends (a transaction-scoped advisory
   * lock). Without it two creates racing in READ COMMITTED each see only their own uncommitted
   * ticket and both stay unmatched.
   */
  lockMatchmaking(tx: Tx, gameId: GameId): Promise<void>;
  /**
   * Oldest searching tickets of a game, locked `FOR UPDATE SKIP LOCKED` so two concurrent
   * matchmakers never pair the same ticket.
   */
  lockSearchingTickets(tx: Tx, gameId: GameId, limit: number): Promise<GenericTicket[]>;
  setTicketStatus(tx: Tx, id: string, status: GenericTicketStatus, matchId?: string): Promise<void>;

  insertSession(tx: Tx, session: GenericSession): Promise<void>;
  /** Locks the session row when `lock` is set. */
  getSession(
    tx: Tx,
    gameId: GameId,
    matchId: string,
    lock: boolean,
  ): Promise<GenericSession | null>;
  /**
   * Writes the mutable fields (status, turn, version, state, outcome, seat counters) when the
   * stored version still equals `expectedVersion`; resolves `false` otherwise.
   */
  saveSession(tx: Tx, session: GenericSession, expectedVersion: number): Promise<boolean>;
  /** Sessions the player sits in, newest first. */
  listActiveSessionIds(tx: Tx, gameId: GameId, subject: string): Promise<string[]>;

  appendEvent(
    tx: Tx,
    gameId: GameId,
    matchId: string,
    event: NewGenericEvent,
    now: Date,
  ): Promise<GenericEvent>;
  listEvents(tx: Tx, gameId: GameId, matchId: string, afterSeq: number): Promise<GenericEvent[]>;

  getCommandResponse(
    tx: Tx,
    gameId: GameId,
    matchId: string,
    subject: string,
    commandId: string,
  ): Promise<{ response: unknown } | null>;
  putCommandResponse(
    tx: Tx,
    gameId: GameId,
    matchId: string,
    subject: string,
    commandId: string,
    response: unknown,
  ): Promise<void>;
}
