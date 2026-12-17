import type { AdvanceRequest, DeadlineKind, GameId } from "@repo/match-core";

/// What the scheduler needs from the outside world, as ports: Postgres on one side, the API on the
/// other. The Postgres and HTTP adapters live in `postgres-ports.ts` and `advance-client.ts`; the
/// tests use in-memory fakes.

/** One row of `match_deadlines`, with the due time as epoch milliseconds. */
export interface DeadlineRow {
  gameId: GameId;
  kind: DeadlineKind;
  subjectId: string;
  dueAtMs: number;
  version: number;
}

export type DeadlineKeyParts = Pick<DeadlineRow, "gameId" | "kind" | "subjectId">;

export interface DeadlineSource {
  /** Rows due at or before `untilMs` (overdue ones included), oldest first, at most `limit`. */
  loadDue(untilMs: number, limit: number): Promise<DeadlineRow[]>;
  find(key: DeadlineKeyParts): Promise<DeadlineRow | null>;
  /** The rows that exist for `keys`, in one read. Keys without a row are simply absent. */
  findMany(keys: readonly DeadlineKeyParts[]): Promise<DeadlineRow[]>;
}

/** Cluster-wide single-leader lock. Held by a dedicated database session. */
export interface LeaderLock {
  /** Tries to take the lock without waiting. */
  tryAcquire(): Promise<boolean>;
  /** Whether this instance still holds it (its session may have dropped). */
  verify(): Promise<boolean>;
  release(): Promise<void>;
}

export interface DeadlineListener {
  /**
   * Starts listening to `match_deadline`. `onReady` fires after every (re)connect, because
   * notifications sent while disconnected are lost and the caller must reload. Resolves with a
   * function that stops listening.
   */
  start(onNotify: (payload: string) => void, onReady: () => void): Promise<() => Promise<void>>;
}

export type AdvanceOutcome =
  /** The API took the request. `next` is the deadline row it now holds, if any. */
  | { kind: "done"; next: { dueAtMs: number; version: number } | null }
  /** Worth retrying: network failure, timeout, 5xx, 408, 429. */
  | { kind: "retry"; reason: string; retryAfterMs?: number }
  /** Will not succeed by retrying: other 4xx. */
  | { kind: "reject"; reason: string };

export interface AdvanceClient {
  advance(request: AdvanceRequest): Promise<AdvanceOutcome>;
}
