import { describe, expect, it } from "vitest";
import { getMatchInsights, parseInsightRange } from "./insights";
import { fixtureEvent, insightFixtureEvents } from "./insights-fixtures";
import { formatCount, formatDuration, formatGameName, formatPercent } from "./insights-format";
import { MemoryInsightsSource, percentileCont } from "./memory-insights";

const NOW = Date.parse("2026-12-17T12:00:00.000Z");
const MIN = 60_000;

function seeded(): MemoryInsightsSource {
  const source = new MemoryInsightsSource();
  for (const { event, at } of insightFixtureEvents("ludo", "chess", NOW))
    source.addEvent(event, at);
  source.setLive([
    {
      gameId: "ludo",
      searchingTickets: 3,
      activeHumanOnly: 4,
      activeWithBots: 2,
      openRooms: 1,
      overdueDeadlines: 5,
    },
  ]);
  return source;
}

describe("parseInsightRange", () => {
  it("accepts the three ranges and falls back to 24 h", () => {
    expect(parseInsightRange("1h")).toBe("1h");
    expect(parseInsightRange("7d")).toBe("7d");
    expect(parseInsightRange(["1h", "7d"])).toBe("1h");
    expect(parseInsightRange("30d")).toBe("24h");
    expect(parseInsightRange(undefined)).toBe("24h");
  });
});

describe("percentileCont", () => {
  it("interpolates like percentile_cont", () => {
    expect(percentileCont([], 0.5)).toBeNull();
    expect(percentileCont([7], 0.9)).toBe(7);
    expect(percentileCont([1, 2, 3, 4], 0.5)).toBe(2.5);
    expect(percentileCont([10, 20, 30, 40, 50], 0.9)).toBe(46);
  });
});

describe("getMatchInsights", () => {
  it("renders empty data: known games with zeros, no relay", async () => {
    const insights = await getMatchInsights(new MemoryInsightsSource(), {
      range: "24h",
      nowMs: NOW,
    });
    expect(insights.games.map((game) => game.gameId)).toEqual(["ludo", "chess"]);
    for (const game of insights.games) {
      expect(game.live).toEqual({
        searchingTickets: 0,
        activeMatches: 0,
        activeHumanOnly: 0,
        activeWithBots: 0,
        openRooms: 0,
        overdueDeadlines: 0,
      });
      expect(game.matchmaking.botFillRate).toBeNull();
      expect(game.matchmaking.waitAll).toEqual({ count: 0, p50Ms: null, p90Ms: null });
      expect(game.matches.averageDurationMs).toBeNull();
      expect(game.bots.matchShare).toBeNull();
      expect(game.bots.byDifficulty).toEqual([]);
      expect(game.advances).toEqual({ relay: 0, cron: 0, cronShare: null });
    }
    expect(insights.relay).toMatchObject({ status: "none", instances: [], warnings: [] });
    expect(insights.generatedAt).toBe("2026-12-17T12:00:00.000Z");
    expect(insights.since).toBe("2026-12-16T12:00:00.000Z");
  });

  it("aggregates seeded telemetry per game", async () => {
    const insights = await getMatchInsights(seeded(), { range: "1h", nowMs: NOW });
    const game = insights.games.find((g) => g.gameId === "ludo");
    expect(game).toBeDefined();
    if (!game) return;

    expect(game.live).toMatchObject({
      searchingTickets: 3,
      activeMatches: 6,
      activeHumanOnly: 4,
      activeWithBots: 2,
      openRooms: 1,
      overdueDeadlines: 5,
    });
    // The five hour old ticket is outside the 1 h window.
    expect(game.matchmaking).toMatchObject({
      ticketsCreated: 4,
      matched: 3,
      matchedWithHumans: 2,
      matchedWithBots: 1,
      cancelled: 1,
      expired: 1,
    });
    expect(game.matchmaking.botFillRate).toBeCloseTo(1 / 3);
    expect(game.matchmaking.waitAll).toEqual({ count: 3, p50Ms: 6_000, p90Ms: 17_200 });
    expect(game.matchmaking.waitHumans).toEqual({ count: 2, p50Ms: 5_000, p90Ms: 5_800 });
    expect(game.matchmaking.waitBots).toEqual({ count: 1, p50Ms: 20_000, p90Ms: 20_000 });

    expect(game.matches).toMatchObject({
      started: 2,
      completed: 3,
      forfeits: 1,
      abandoned: 1,
      aborted: 0,
      timeouts: 0,
      turnTimeouts: 1,
      afkTakeovers: 1,
    });
    expect(game.matches.averageDurationMs).toBe((600_000 + 300_000 + 100_000) / 3);

    expect(game.bots.matchesWithBots).toBe(1);
    expect(game.bots.matchShare).toBe(0.5);
    expect(game.bots.byDifficulty).toEqual([
      { difficulty: "easy", humanWins: 1, botWins: 0, unknown: 0, humanWinRate: 1 },
      { difficulty: "medium", humanWins: 1, botWins: 1, unknown: 0, humanWinRate: 0.5 },
    ]);
    expect(game.advances).toEqual({ relay: 3, cron: 1, cronShare: 0.25 });

    const chess = insights.games.find((g) => g.gameId === "chess");
    expect(chess?.matches.started).toBe(1);
    expect(chess?.matchmaking.ticketsCreated).toBe(0);
  });

  it("widens the window with the range", async () => {
    const hour = await getMatchInsights(seeded(), { range: "1h", nowMs: NOW });
    const day = await getMatchInsights(seeded(), { range: "24h", nowMs: NOW });
    expect(hour.games[0]?.matchmaking.ticketsCreated).toBe(4);
    expect(day.games[0]?.matchmaking.ticketsCreated).toBe(5);
  });

  it("lists a game that only exists in telemetry after the known games", async () => {
    const source = new MemoryInsightsSource().addEvent(
      { gameId: "dominoes", subjectKind: "human", event: "ticket_created" },
      NOW - MIN,
    );
    const insights = await getMatchInsights(source, { range: "1h", nowMs: NOW });
    expect(insights.games.map((g) => g.gameId)).toEqual(["ludo", "chess", "dominoes"]);
    expect(insights.games[2]?.matchmaking.ticketsCreated).toBe(1);
  });
});

describe("relay health", () => {
  const beat = (id: string, ageMs: number, isLeader: boolean, payload: unknown = {}) => ({
    instanceId: id,
    isLeader,
    updatedAt: new Date(NOW - ageMs),
    payload,
  });

  it("is healthy with a fresh leader, and reads the payload defensively", async () => {
    const source = new MemoryInsightsSource().setHeartbeats([
      beat("b", 5_000, false, "garbage"),
      beat("a", 1_000, true, {
        version: "1.2.3",
        sockets: 12,
        rooms: 4,
        timersArmed: 9,
        schedulerLagP50Ms: 8,
        schedulerLagP95Ms: 40,
        startedAt: "2026-12-17T10:00:00.000Z",
        lastFireAt: "2026-12-17T11:59:58.000Z",
        fires: 100,
        failures: 1,
      }),
    ]);
    const { relay } = await getMatchInsights(source, { range: "1h", nowMs: NOW });
    expect(relay.status).toBe("healthy");
    expect(relay.warnings).toEqual([]);
    expect(relay.instances.map((i) => i.instanceId)).toEqual(["a", "b"]);
    expect(relay.instances[0]).toMatchObject({
      isLeader: true,
      ageMs: 1_000,
      stale: false,
      version: "1.2.3",
      sockets: 12,
      rooms: 4,
      timersArmed: 9,
      schedulerLagP50Ms: 8,
      schedulerLagP95Ms: 40,
      fires: 100,
      failures: 1,
    });
    expect(relay.instances[1]).toMatchObject({ version: null, sockets: null, stale: false });
  });

  it("degrades when every heartbeat is stale or nobody leads", async () => {
    const stale = await getMatchInsights(
      new MemoryInsightsSource().setHeartbeats([beat("a", 120_000, true)]),
      { range: "1h", nowMs: NOW },
    );
    expect(stale.relay.status).toBe("degraded");
    expect(stale.relay.instances[0]?.stale).toBe(true);
    expect(stale.relay.warnings[0]).toMatch(/heartbeat/);

    const leaderless = await getMatchInsights(
      new MemoryInsightsSource().setHeartbeats([beat("a", 1_000, false)]),
      { range: "1h", nowMs: NOW },
    );
    expect(leaderless.relay.status).toBe("degraded");
    expect(leaderless.relay.warnings[0]).toMatch(/lock/);
  });

  it("degrades when the cron fallback carries a large share of the advances", async () => {
    const source = new MemoryInsightsSource().setHeartbeats([beat("a", 1_000, true)]);
    for (let i = 0; i < 6; i++) source.addEvent(fixtureEvent("ludo", "relay_advance"), NOW - MIN);
    for (let i = 0; i < 4; i++) source.addEvent(fixtureEvent("ludo", "cron_advance"), NOW - MIN);
    const { relay } = await getMatchInsights(source, { range: "1h", nowMs: NOW });
    expect(relay.advances).toEqual({ relay: 6, cron: 4, cronShare: 0.4 });
    expect(relay.status).toBe("degraded");
    expect(relay.warnings[0]).toMatch(/40% of advances/);
  });

  it("does not warn about the cron share when no relay instance reports", async () => {
    const source = new MemoryInsightsSource();
    for (let i = 0; i < 12; i++) source.addEvent(fixtureEvent("ludo", "cron_advance"), NOW - MIN);
    const { relay } = await getMatchInsights(source, { range: "1h", nowMs: NOW });
    expect(relay.advances).toEqual({ relay: 0, cron: 12, cronShare: 1 });
    expect(relay.status).toBe("none");
    expect(relay.warnings).toEqual([]);
  });

  it("does not warn about a high cron share over very few advances", async () => {
    const source = new MemoryInsightsSource().setHeartbeats([beat("a", 1_000, true)]);
    source.addEvent(fixtureEvent("ludo", "cron_advance"), NOW - MIN);
    const { relay } = await getMatchInsights(source, { range: "1h", nowMs: NOW });
    expect(relay.status).toBe("healthy");
  });
});

describe("display formatting", () => {
  it("formats durations", () => {
    expect(formatDuration(null)).toBe("-");
    expect(formatDuration(42)).toBe("42 ms");
    expect(formatDuration(1_500)).toBe("1.5 s");
    expect(formatDuration(17_200)).toBe("17 s");
    expect(formatDuration(180_000)).toBe("3 min");
    expect(formatDuration(185_000)).toBe("3 min 5 s");
    expect(formatDuration(2 * 3_600_000 + 4 * 60_000)).toBe("2 h 4 min");
  });

  it("formats percentages, counts and game names", () => {
    expect(formatPercent(null)).toBe("-");
    expect(formatPercent(0.4)).toBe("40%");
    expect(formatPercent(1 / 3)).toBe("33.3%");
    expect(formatCount(1234567)).toBe("1,234,567");
    expect(formatCount(null)).toBe("-");
    expect(formatGameName("ludo")).toBe("Ludo");
    expect(formatGameName("dice-duel")).toBe("Dice Duel");
  });
});
