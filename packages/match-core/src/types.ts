/// Shared vocabulary for the match service. Pure types: nothing here touches
/// a database, an HTTP framework or a clock.

/** Stable game identifier, e.g. `"ludo"`, `"chess"`. Must not contain `:`. */
export type GameId = string;

/** What a scheduled deadline is about. */
export type DeadlineKind = "match" | "ticket" | "room";

/** Identity of a deadline row: one live deadline per `(gameId, kind, id)`. */
export interface DeadlineKey {
  gameId: GameId;
  kind: DeadlineKind;
  id: string;
}

/**
 * A due moment. `version` increases whenever the owning row rewrites the
 * deadline, so a timer that fires for a stale version can be recognised and
 * dropped by the advance handler.
 */
export interface DeadlineRef extends DeadlineKey {
  /** ISO-8601 instant the deadline falls due. */
  dueAt: string;
  version: number;
}

/**
 * Canonical key of a matchmaking queue. Tickets only ever match inside one
 * queue. Build it with `queueKey` so equal parameters produce equal keys.
 */
export type QueueKey = string;

/** One seat of one match. */
export interface SeatRef {
  gameId: GameId;
  matchId: string;
  seat: number;
}

/** Whether the actor behind a ticket, seat or move is a person or a server bot. */
export type SubjectKind = "human" | "bot";

export type MatchEndReason = "completed" | "forfeit" | "abandoned" | "timeout" | "aborted";

interface TelemetryBase {
  gameId: GameId;
  matchId?: string;
  ticketId?: string;
  subjectKind: SubjectKind;
  /** Duration the event is about (queue wait, think time, lag), in ms. */
  valueMs?: number;
  /** Small, JSON-safe extra detail. Never put PII or Firebase uids here. */
  meta?: Record<string, unknown>;
}

export type MatchTelemetryEvent =
  | (TelemetryBase & { event: "ticket_created" })
  | (TelemetryBase & { event: "ticket_cancelled" })
  | (TelemetryBase & { event: "ticket_expired" })
  | (TelemetryBase & { event: "matched" })
  | (TelemetryBase & { event: "bot_filled" })
  | (TelemetryBase & { event: "match_started" })
  | (TelemetryBase & { event: "match_ended"; reason: MatchEndReason })
  | (TelemetryBase & { event: "turn_timeout" })
  | (TelemetryBase & { event: "afk_takeover" })
  | (TelemetryBase & { event: "relay_advance" })
  | (TelemetryBase & { event: "cron_advance" });

export type MatchTelemetryEventName = MatchTelemetryEvent["event"];

/** Every telemetry event name, for validation and admin dashboards. */
export const MATCH_TELEMETRY_EVENT_NAMES: readonly MatchTelemetryEventName[] = [
  "ticket_created",
  "ticket_cancelled",
  "ticket_expired",
  "matched",
  "bot_filled",
  "match_started",
  "match_ended",
  "turn_timeout",
  "afk_takeover",
  "relay_advance",
  "cron_advance",
];

export const MATCH_END_REASONS: readonly MatchEndReason[] = [
  "completed",
  "forfeit",
  "abandoned",
  "timeout",
  "aborted",
];
