import {
  db,
  eq,
  ludoMatches,
  ludoPlayers,
  matchDeadlines,
  matchRooms,
  matchSeats,
  matchSessions,
  matchTelemetry,
  matchTickets,
  relayHeartbeats,
} from "@repo/db";
import { describe, expect, it } from "vitest";
import { getMatchInsights } from "./insights";
import { DrizzleMatchInsightsSource } from "./insights-drizzle";
import { insightFixtureEvents } from "./insights-fixtures";
import { MemoryInsightsSource } from "./memory-insights";

/**
 * Runs the admin insight queries against an isolated PostgreSQL database that already has the
 * migrations applied (CI applies them to a fresh database first). Skipped unless
 * MATCH_TEST_DATABASE_URL is set (never point it at a shared or remote database). The same
 * telemetry is fed to the in-memory source and the answers must match, so the SQL and the
 * memory rules cannot drift apart.
 */
const url = process.env.MATCH_TEST_DATABASE_URL;
if (url) process.env.DATABASE_URL = url;
const suite = describe.skipIf(!url);

const NOW = Date.parse("2026-12-17T12:00:00.000Z");
const MIN = 60_000;
const suffix = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

async function insertTelemetry(gameId: string, otherGameId: string) {
  const fixture = insightFixtureEvents(gameId, otherGameId, NOW);
  await db.insert(matchTelemetry).values(
    fixture.map(({ event, at }) => ({
      gameId: event.gameId,
      event: event.event,
      matchId: event.matchId ?? null,
      ticketId: event.ticketId ?? null,
      subjectKind: event.subjectKind,
      valueMs: event.valueMs === undefined ? null : Math.round(event.valueMs),
      reason: event.event === "match_ended" ? event.reason : null,
      meta: event.meta ?? null,
      createdAt: new Date(at),
    })),
  );
  return fixture;
}

suite("admin multiplayer insights on PostgreSQL", () => {
  it("aggregates telemetry exactly like the in-memory source", async () => {
    const gameId = `ins-${suffix()}`;
    const otherGameId = `${gameId}-b`;
    try {
      const fixture = await insertTelemetry(gameId, otherGameId);
      const memory = new MemoryInsightsSource();
      for (const { event, at } of fixture) memory.addEvent(event, at);

      for (const range of ["1h", "24h", "7d"] as const) {
        const [fromDb, fromMemory] = await Promise.all([
          getMatchInsights(new DrizzleMatchInsightsSource(), { range, nowMs: NOW }),
          getMatchInsights(memory, { range, nowMs: NOW }),
        ]);
        for (const id of [gameId, otherGameId]) {
          const real = fromDb.games.find((game) => game.gameId === id);
          const expected = fromMemory.games.find((game) => game.gameId === id);
          expect(real).toBeDefined();
          expect(real).toEqual(expected);
        }
      }

      const hour = await getMatchInsights(new DrizzleMatchInsightsSource(), {
        range: "1h",
        nowMs: NOW,
      });
      const game = hour.games.find((g) => g.gameId === gameId);
      expect(game?.matchmaking).toMatchObject({
        ticketsCreated: 4,
        matched: 3,
        matchedWithBots: 1,
      });
      expect(game?.matchmaking.waitAll).toEqual({ count: 3, p50Ms: 6_000, p90Ms: 17_200 });
      expect(game?.bots.byDifficulty).toHaveLength(2);
    } finally {
      for (const id of [gameId, otherGameId]) {
        await db.delete(matchTelemetry).where(eq(matchTelemetry.gameId, id));
      }
    }
  });

  it("reads live counts, overdue deadlines and relay heartbeats", async () => {
    const gameId = `ins-live-${suffix()}`;
    const instanceId = `relay-${suffix()}`;
    const at = (agoMs: number) => new Date(NOW - agoMs);
    try {
      await db.insert(matchTickets).values([
        { id: `${gameId}-t1`, gameId, subject: "u1", queueKey: "q", expiresAt: at(-MIN) },
        { id: `${gameId}-t2`, gameId, subject: "u2", queueKey: "q", expiresAt: at(-MIN) },
        {
          id: `${gameId}-t3`,
          gameId,
          subject: "u3",
          queueKey: "q",
          status: "cancelled",
          expiresAt: at(-MIN),
        },
      ]);
      await db.insert(matchSessions).values([
        { gameId, matchId: "human", queueKey: "q", state: {} },
        { gameId, matchId: "bots", queueKey: "q", state: {} },
        { gameId, matchId: "done", queueKey: "q", state: {}, status: "finished" },
      ]);
      await db.insert(matchSeats).values([
        { gameId, matchId: "human", seat: 0, subject: "u1", publicId: "s1" },
        { gameId, matchId: "bots", seat: 0, subject: "u2", publicId: "s2" },
        { gameId, matchId: "bots", seat: 1, isBot: true, publicId: "s3" },
      ]);
      await db.insert(matchRooms).values([
        { gameId, code: "OPEN", hostSubject: "u1", config: {}, expiresAt: at(-MIN) },
        { gameId, code: "OLD", hostSubject: "u1", config: {}, expiresAt: at(MIN) },
      ]);
      await db.insert(matchDeadlines).values([
        { gameId, kind: "match", subjectId: "late", dueAt: at(MIN) },
        { gameId, kind: "match", subjectId: "just", dueAt: at(1_000) },
        { gameId, kind: "match", subjectId: "future", dueAt: at(-MIN) },
      ]);
      await db.insert(relayHeartbeats).values({
        instanceId,
        isLeader: true,
        updatedAt: at(2_000),
        payload: { version: "9.9.9", sockets: 3, schedulerLagP95Ms: 12 },
      });

      const insights = await getMatchInsights(new DrizzleMatchInsightsSource(), {
        range: "1h",
        nowMs: NOW,
      });
      const game = insights.games.find((g) => g.gameId === gameId);
      expect(game?.live).toEqual({
        searchingTickets: 2,
        activeMatches: 2,
        activeHumanOnly: 1,
        activeWithBots: 1,
        openRooms: 1,
        overdueDeadlines: 1,
      });
      // The Ludo and Chess queries run against the real tables too, whatever they hold.
      for (const id of ["ludo", "chess"]) {
        expect(
          insights.games.find((g) => g.gameId === id)?.live.searchingTickets,
        ).toBeGreaterThanOrEqual(0);
      }
      const instance = insights.relay.instances.find((i) => i.instanceId === instanceId);
      expect(instance).toMatchObject({
        isLeader: true,
        ageMs: 2_000,
        stale: false,
        version: "9.9.9",
        sockets: 3,
        schedulerLagP95Ms: 12,
      });
    } finally {
      await db.delete(matchDeadlines).where(eq(matchDeadlines.gameId, gameId));
      await db.delete(matchRooms).where(eq(matchRooms.gameId, gameId));
      await db.delete(matchSessions).where(eq(matchSessions.gameId, gameId));
      await db.delete(matchTickets).where(eq(matchTickets.gameId, gameId));
      await db.delete(relayHeartbeats).where(eq(relayHeartbeats.instanceId, instanceId));
    }
  });

  it("keeps a Ludo match whose human seat the server took over (AFK) under humans only", async () => {
    // The Ludo tables are shared with other suites, so compare against what is already there
    // and use an app id no other row has.
    const appId = `ins-ludo-${suffix()}`;
    const environment = "debug";
    const live = async () =>
      (await new DrizzleMatchInsightsSource().live(new Date(NOW))).find(
        (row) => row.gameId === "ludo",
      );
    const before = await live();
    const match = (matchId: string) => ({
      appId,
      environment,
      matchId,
      mode: "quick",
      status: "active",
      seatCount: 2,
      rulesVersion: "test",
      currentTurnSeat: 0,
      phase: "awaiting_roll",
      matchOrigin: "matchmaking",
    });
    const seat = (matchId: string, seatNo: number, subject: string, isBot = false) => ({
      appId,
      environment,
      matchId,
      seat: seatNo,
      subject,
      isBot,
    });
    try {
      await db
        .insert(ludoMatches)
        .values([match("humans"), match("afk-takeover"), match("bot-filled")]);
      await db.insert(ludoPlayers).values([
        seat("humans", 0, "uid-1"),
        seat("humans", 1, "uid-2"),
        // The server plays uid-3's seat after missed turns; the seat keeps the human's subject.
        seat("afk-takeover", 0, "uid-3", true),
        seat("afk-takeover", 1, "uid-4"),
        // A matchmaking bot fill has a `bot:` subject.
        seat("bot-filled", 0, "uid-5"),
        seat("bot-filled", 1, "bot:11111111-2222-3333-4444-555555555555", true),
      ]);

      const after = await live();
      expect((after?.activeHumanOnly ?? 0) - (before?.activeHumanOnly ?? 0)).toBe(2);
      expect((after?.activeWithBots ?? 0) - (before?.activeWithBots ?? 0)).toBe(1);
    } finally {
      await db.delete(ludoMatches).where(eq(ludoMatches.appId, appId));
    }
  });
});
