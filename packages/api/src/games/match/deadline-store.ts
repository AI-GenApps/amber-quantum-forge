import type { DeadlineKey, DeadlineRef, GameId } from "@repo/match-core";

/// Read and claim side of `match_deadlines`, used by the advance endpoint and the cron sweep.
/// The write side is the core `MatchScheduler` port, which games call inside their own
/// transactions.

export interface ClaimedDeadline {
  /** The deadline as it was before it was leased. */
  ref: DeadlineRef;
  /** The temporary `dueAt` the row carries while the claim is being processed. */
  leaseUntil: string;
}

export interface ClaimOptions {
  nowMs: number;
  /** Only rows overdue by more than this are claimed (the relay gets the first chance). */
  overdueMs: number;
  /** How long a claimed row is hidden from other sweepers. */
  leaseMs: number;
  /** Only these games are claimed; rows of unregistered games are left alone. */
  gameIds: readonly GameId[];
}

export interface DeadlineStore {
  find(key: DeadlineKey): Promise<DeadlineRef | null>;
  /**
   * Replaces (`ref`) or removes (`null`) the deadline of `key` in its own transaction, after the
   * game's handler has committed. Handlers write their own deadline in their own transaction, so
   * this is a safety net for handlers that do not, and it never overrides newer state: a replace
   * is ignored when the stored version is newer than `ref`'s, and a remove only deletes a row
   * whose version is not above `observedVersion` (the version the timer fired for).
   */
  apply(key: DeadlineKey, next: DeadlineRef | null, observedVersion: number): Promise<void>;
  /**
   * Claims the oldest overdue row by moving its `dueAt` to the lease end, so concurrent sweepers
   * (and a crashed handler) never process or lose it: unless the handler rewrites or clears the
   * row, it is retried once the lease runs out.
   * Never holds a row lock while the game handler runs, because the handler rewrites the same row
   * in its own transaction.
   */
  claimOverdue(options: ClaimOptions): Promise<ClaimedDeadline | null>;
}
