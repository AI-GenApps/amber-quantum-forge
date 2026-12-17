/// Fixtures for the admin multiplayer tests: a `MatchInsightsSource` built from plain rows, so
/// the real aggregation (`getMatchInsights`) runs without Postgres. Not imported by the app.
import type { MatchInsightsSource } from "@repo/api/match-insights";

const MIN = 60_000;

export const NOW = Date.parse("2026-12-17T12:00:00.000Z");

/** A source that returns no telemetry, no live rows and no relay instance. */
export const emptySource: MatchInsightsSource = {
  eventCounts: async () => [],
  waitPercentiles: async () => [],
  botOutcomes: async () => [],
  live: async () => [],
  heartbeats: async () => [],
};

const count = (
  gameId: string,
  event: string,
  n: number,
  extra: {
    reason?: string | null;
    withBots?: boolean;
    valueSumMs?: number;
    valueCount?: number;
  } = {},
) => ({
  gameId,
  event,
  reason: extra.reason ?? null,
  withBots: extra.withBots ?? false,
  count: n,
  distinctMatches: n,
  valueSumMs: extra.valueSumMs ?? 0,
  valueCount: extra.valueCount ?? 0,
});

/**
 * Representative figures: Ludo with human and bot-filled matches, an AFK takeover and a stale
 * relay beside a healthy-looking one; chess with nothing (all zero); a game the page has never
 * heard of (`dice-duel`).
 */
export const representativeSource: MatchInsightsSource = {
  eventCounts: async () => [
    count("ludo", "ticket_created", 10),
    count("ludo", "matched", 6),
    count("ludo", "matched", 2, { withBots: true }),
    count("ludo", "ticket_cancelled", 1),
    count("ludo", "ticket_expired", 1),
    count("ludo", "match_started", 6),
    count("ludo", "match_started", 2, { withBots: true }),
    count("ludo", "match_ended", 5, {
      reason: "completed",
      valueSumMs: 5 * 300_000,
      valueCount: 5,
    }),
    count("ludo", "match_ended", 1, { reason: "forfeit" }),
    count("ludo", "turn_timeout", 4),
    count("ludo", "afk_takeover", 1),
    count("ludo", "relay_advance", 30),
    count("ludo", "cron_advance", 10),
    count("dice-duel", "match_started", 3),
  ],
  waitPercentiles: async () => [
    { gameId: "ludo", scope: "all", count: 8, p50Ms: 4_000, p90Ms: 20_000 },
    { gameId: "ludo", scope: "human", count: 6, p50Ms: 3_000, p90Ms: 9_000 },
    { gameId: "ludo", scope: "bot", count: 2, p50Ms: 20_000, p90Ms: 20_000 },
  ],
  botOutcomes: async () => [
    { gameId: "ludo", difficulty: "medium", outcome: "human_won", count: 3 },
    { gameId: "ludo", difficulty: "medium", outcome: "bot_won", count: 1 },
    { gameId: "ludo", difficulty: "takeover", outcome: "unknown", count: 1 },
  ],
  live: async () => [
    {
      gameId: "ludo",
      searchingTickets: 2,
      activeHumanOnly: 5,
      activeWithBots: 2,
      openRooms: 3,
      overdueDeadlines: 1,
    },
  ],
  heartbeats: async () => [
    {
      instanceId: "relay-a",
      isLeader: true,
      updatedAt: new Date(NOW - 2_000),
      payload: { version: "1.2.3", sockets: 12, rooms: 4, timersArmed: 6 },
    },
    {
      instanceId: "relay-b",
      isLeader: false,
      updatedAt: new Date(NOW - 5 * MIN),
      payload: { version: "1.2.2" },
    },
  ],
};
