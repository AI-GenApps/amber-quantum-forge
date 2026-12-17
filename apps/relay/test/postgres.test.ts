import { afterAll, describe, expect, it } from "bun:test";
import { parseDeadlineNotify } from "@repo/match-core";
import postgres from "postgres";
import { silentLogger } from "../src/log";
import {
  PostgresDeadlineListener,
  PostgresDeadlineSource,
  PostgresHeartbeatSink,
  PostgresLeaderLock,
} from "../src/postgres-ports";
import { DeadlineScheduler } from "../src/scheduler";
import { FakeAdvance, flush } from "./support";

/// The relay's Postgres adapters against a real database with migration 0018 applied. Skipped
/// unless MATCH_TEST_DATABASE_URL is set (CI sets it for a throwaway database; never point it at a
/// shared or remote one).
const url = process.env.MATCH_TEST_DATABASE_URL;
const suite = describe.skipIf(!url);

const suffix = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const clients: Array<ReturnType<typeof postgres>> = [];

function connect(options: postgres.Options<Record<string, never>> = {}) {
  const sql = postgres(url as string, { max: 4, onnotice: () => {}, ...options });
  clients.push(sql);
  return sql;
}

afterAll(async () => {
  await Promise.all(clients.map((sql) => sql.end({ timeout: 2 })));
});

async function until(read: () => boolean, timeoutMs = 5_000): Promise<void> {
  const started = Date.now();
  while (!read()) {
    if (Date.now() - started > timeoutMs) throw new Error("timed out");
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

suite("relay adapters on PostgreSQL", () => {
  it("reads due_at as UTC whatever the session time zone is", async () => {
    // A session far from UTC: a local-time reading would be off by hours.
    const sql = connect({ connection: { TimeZone: "America/New_York" } });
    const gameId = `g-${suffix()}`;
    await sql`insert into match_deadlines (game_id, kind, subject_id, due_at, version)
      values (${gameId}, 'match', 'prod:m1', '2026-12-16 12:00:00', 3)`;
    try {
      const source = new PostgresDeadlineSource(sql);
      const dueMs = Date.parse("2026-12-16T12:00:00Z");
      const mine = async (until: number) =>
        (await source.loadDue(until, 10_000)).filter((r) => r.gameId === gameId);
      expect(await mine(dueMs - 1)).toEqual([]);
      expect(await mine(dueMs)).toEqual([
        { gameId, kind: "match", subjectId: "prod:m1", dueAtMs: dueMs, version: 3 },
      ]);
      expect(await source.find({ gameId, kind: "match", subjectId: "prod:m1" })).toEqual({
        gameId,
        kind: "match",
        subjectId: "prod:m1",
        dueAtMs: dueMs,
        version: 3,
      });
      expect(await source.find({ gameId, kind: "match", subjectId: "nope" })).toBeNull();
      const many = await source.findMany([
        { gameId, kind: "match", subjectId: "prod:m1" },
        { gameId, kind: "match", subjectId: "nope" },
      ]);
      expect(many.map((r) => r.subjectId)).toEqual(["prod:m1"]);
      expect(await source.findMany([])).toEqual([]);
    } finally {
      await sql`delete from match_deadlines where game_id = ${gameId}`;
    }
  });

  it("follows the NOTIFY trigger for inserts, updates and deletes, subject ids with colons whole", async () => {
    const sql = connect();
    const gameId = `g-${suffix()}`;
    const seen: string[] = [];
    let ready = 0;
    const stop = await new PostgresDeadlineListener(sql).start(
      (payload) => {
        if (payload.startsWith(`${gameId}:`)) seen.push(payload);
      },
      () => {
        ready += 1;
      },
    );
    try {
      await until(() => ready > 0);
      await sql`insert into match_deadlines (game_id, kind, subject_id, due_at, version)
        values (${gameId}, 'ticket', 'prod:abc:def', now() at time zone 'utc', 1)`;
      await sql`update match_deadlines set version = 2 where game_id = ${gameId}`;
      await sql`delete from match_deadlines where game_id = ${gameId}`;
      await until(() => seen.length === 3);
      for (const payload of seen) {
        expect(parseDeadlineNotify(payload)).toEqual({
          gameId,
          kind: "ticket",
          subjectId: "prod:abc:def",
        });
      }
    } finally {
      await stop();
      await sql`delete from match_deadlines where game_id = ${gameId}`;
    }
  });

  it("gives the leader lock to one session at a time and hands it over on release", async () => {
    const first = new PostgresLeaderLock(connect());
    const second = new PostgresLeaderLock(connect());
    expect(await first.tryAcquire()).toBe(true);
    expect(await first.verify()).toBe(true);
    expect(await second.tryAcquire()).toBe(false);
    expect(await second.verify()).toBe(false);
    await first.release();
    expect(await first.verify()).toBe(false);
    expect(await second.tryAcquire()).toBe(true);
    await second.release();
  });

  it("loses the lock when its session ends", async () => {
    const holder = connect();
    const lock = new PostgresLeaderLock(holder);
    expect(await lock.tryAcquire()).toBe(true);
    const other = new PostgresLeaderLock(connect());
    expect(await other.tryAcquire()).toBe(false);
    await holder.end({ timeout: 1 });
    expect(await lock.verify()).toBe(false);
    expect(await other.tryAcquire()).toBe(true);
    await other.release();
  });

  it("upserts the heartbeat row with a UTC timestamp", async () => {
    const sql = connect({ connection: { TimeZone: "Asia/Kolkata" } });
    const sink = new PostgresHeartbeatSink(sql);
    const instanceId = `relay-test-${suffix()}`;
    const payload = {
      version: "t",
      startedAt: "2026-12-16T12:00:00.000Z",
      sockets: 3,
      rooms: 1,
      timersArmed: 2,
      schedulerLagP50Ms: 5,
      schedulerLagP95Ms: 12,
      lastFireAt: null,
      fires: 0,
      failures: 0,
    };
    try {
      await sink.write(instanceId, payload, false);
      await sink.write(instanceId, { ...payload, sockets: 4 }, true);
      const rows = await sql<{ payload: { sockets: number }; is_leader: boolean; at: string }[]>`
        select payload, is_leader, extract(epoch from updated_at)::float8 as at
        from relay_heartbeats where instance_id = ${instanceId}`;
      expect(rows).toHaveLength(1);
      expect(rows[0]?.payload.sockets).toBe(4);
      expect(rows[0]?.is_leader).toBe(true);
      expect(Math.abs(Number(rows[0]?.at) * 1000 - Date.now())).toBeLessThan(60_000);
    } finally {
      await sql`delete from relay_heartbeats where instance_id = ${instanceId}`;
    }
  });

  it("fires an inserted deadline through the scheduler on the real database", async () => {
    const sql = connect();
    const gameId = `g-${suffix()}`;
    const advance = new FakeAdvance();
    advance.onRequest = (request) => {
      // Only this test's rows: the database may hold others.
      if (request.gameId === gameId) {
        void sql`delete from match_deadlines where game_id = ${request.gameId}`;
      }
    };
    const scheduler = new DeadlineScheduler({
      source: new PostgresDeadlineSource(sql),
      lock: new PostgresLeaderLock(connect()),
      listener: new PostgresDeadlineListener(connect()),
      advance,
      log: silentLogger,
    });
    try {
      await scheduler.start();
      expect(scheduler.isLeader()).toBe(true);
      await sql`insert into match_deadlines (game_id, kind, subject_id, due_at, version)
        values (${gameId}, 'match', 'prod:m7', (now() at time zone 'utc') + interval '1 second', 5)`;
      await until(() => advance.requests.some((r) => r.gameId === gameId));
      await flush();
      const mine = advance.requests.filter((r) => r.gameId === gameId);
      expect(mine).toEqual([{ gameId, kind: "match", subjectId: "prod:m7", version: 5 }]);
    } finally {
      await scheduler.stop(500);
      await sql`delete from match_deadlines where game_id = ${gameId}`;
    }
  });
});
