import type { MatchTelemetryEvent } from "@repo/match-core";

/// Telemetry shared by the insights unit test (memory source) and the Postgres parity test, so
/// the SQL and the in-memory source are checked against the same expectations.

const MIN = 60_000;
const HOUR = 60 * MIN;

type Event = MatchTelemetryEvent;

export interface FixtureEvent {
  event: Event;
  /** Instant of the event, ms since the epoch. */
  at: number;
}

/** A telemetry event of `gameId` (reason only for `match_ended`). */
export function fixtureEvent<E extends Event["event"]>(
  gameId: string,
  event: E,
  extra: Partial<Event> & { reason?: string } = {},
): Event {
  return { gameId, subjectKind: "human", event, ...extra } as Event;
}

/**
 * Four tickets (two matched with each other, one bot-filled, one cancelled), two started matches
 * (one with a bot), bot outcomes by difficulty, relay and cron advances, one event five hours old
 * (outside a 1 h window) and one chess-like event of `otherGameId`.
 */
export function insightFixtureEvents(
  gameId: string,
  otherGameId: string,
  nowMs: number,
): FixtureEvent[] {
  const ev = (
    event: Event["event"],
    extra: Partial<Event> & { reason?: string },
    agoMs: number,
  ) => ({
    event: fixtureEvent(gameId, event, extra),
    at: nowMs - agoMs,
  });
  return [
    ev("ticket_created", { ticketId: "t1" }, 50 * MIN),
    ev("ticket_created", { ticketId: "t2" }, 50 * MIN),
    ev("ticket_created", { ticketId: "t3" }, 40 * MIN),
    ev("ticket_created", { ticketId: "t4" }, 30 * MIN),
    ev("matched", { ticketId: "t1", matchId: "m1", valueMs: 4_000 }, 49 * MIN),
    ev("matched", { ticketId: "t2", matchId: "m1", valueMs: 6_000 }, 49 * MIN),
    ev("bot_filled", { subjectKind: "bot", matchId: "m2", valueMs: 20_000 }, 39 * MIN),
    ev("matched", { ticketId: "t3", matchId: "m2", valueMs: 20_000 }, 39 * MIN),
    ev("ticket_cancelled", { ticketId: "t4", valueMs: 9_000 }, 29 * MIN),
    ev("ticket_expired", { ticketId: "t5" }, 20 * MIN),
    ev("match_started", { matchId: "m1", meta: { botSeats: 0 } }, 49 * MIN),
    ev("match_started", { matchId: "m2", meta: { botSeats: 1 } }, 39 * MIN),
    ev(
      "match_ended",
      { matchId: "m1", reason: "completed", valueMs: 600_000, meta: { botSeats: 0 } },
      35 * MIN,
    ),
    ev(
      "match_ended",
      {
        matchId: "m2",
        reason: "completed",
        valueMs: 300_000,
        meta: { botSeats: 1, botDifficulty: "medium", humanWon: false },
      },
      30 * MIN,
    ),
    ev(
      "match_ended",
      {
        matchId: "m3",
        reason: "forfeit",
        meta: { botSeats: 1, botDifficulty: "medium", humanWon: true },
      },
      20 * MIN,
    ),
    ev(
      "match_ended",
      {
        matchId: "m4",
        reason: "completed",
        valueMs: 100_000,
        meta: { botSeats: 1, botDifficulty: "easy", humanWon: true },
      },
      10 * MIN,
    ),
    ev("match_ended", { matchId: "m5", reason: "abandoned" }, 10 * MIN),
    ev("turn_timeout", { matchId: "m2" }, 38 * MIN),
    ev("afk_takeover", { subjectKind: "bot", matchId: "m2", meta: { botSeats: 1 } }, 37 * MIN),
    ev("relay_advance", { subjectKind: "bot", valueMs: 40 }, 36 * MIN),
    ev("relay_advance", { valueMs: 60 }, 36 * MIN),
    ev("relay_advance", { valueMs: 70 }, 36 * MIN),
    ev("cron_advance", { valueMs: 9_000 }, 36 * MIN),
    ev("ticket_created", { ticketId: "old" }, 5 * HOUR),
    {
      event: fixtureEvent(otherGameId, "match_started", { matchId: "c1" }),
      at: nowMs - 15 * MIN,
    },
  ];
}
