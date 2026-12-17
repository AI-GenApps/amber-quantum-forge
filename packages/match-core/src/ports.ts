import type { RelayPublishFrame } from "./relay/frames";
import type { DeadlineKey, DeadlineRef, MatchTelemetryEvent, SubjectKind } from "./types";

/// Ports the API implements with Drizzle (scheduler, telemetry), the relay
/// client (transport) and each game (advance handler). The transaction type is
/// a generic parameter so the core never imports a database driver.

/** Records the next moment a match, ticket or room needs attention. */
export interface MatchScheduler<Tx = unknown> {
  /** Insert or replace the deadline for `ref`'s key, inside the caller's transaction. */
  upsert(tx: Tx, ref: DeadlineRef): Promise<void>;
  /** Remove the deadline for `key`, inside the caller's transaction. */
  clear(tx: Tx, key: DeadlineKey): Promise<void>;
}

/**
 * Fans a frame out to connected clients. Fire-and-forget after commit: an
 * implementation must swallow its own failures (and report them through
 * telemetry or logs) so a relay outage never fails a game command.
 */
export interface MatchTransport {
  publish(frame: RelayPublishFrame): Promise<void>;
}

/** Appends telemetry. `tx` is `null` when the caller has no open transaction. */
export interface MatchTelemetry<Tx = unknown> {
  record(tx: Tx | null, event: MatchTelemetryEvent): Promise<void>;
}

export interface AdvanceResult {
  /** The deadline to arm next, `null` to clear it, or absent when unchanged. */
  next?: DeadlineRef | null;
  /**
   * Who acted in the advanced turn (a bot seat or a human whose turn was missed). Feeds the
   * human/bot split of the advance telemetry; absent means `human`.
   */
  subjectKind?: SubjectKind;
}

/**
 * A game's idempotent "something may be due" entry point. The relay timer, the
 * cron sweep and lazy reads all call it; calling it early or twice is a no-op.
 */
export interface GameAdvanceHandler {
  gameId: string;
  advance(ref: DeadlineKey & { version?: number }, nowIso: string): Promise<AdvanceResult>;
}
