import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  db,
  eq,
  inArray,
  ludoMatchmakingTickets,
  matchDeadlines,
  matchRequestNonces,
  matchTelemetry,
  sql,
} from "@repo/db";
import { describe, expect, it } from "vitest";
import { DrizzleLudoStore } from "../ludo/drizzle-store";
import { LudoTicketConflictError } from "../ludo/errors";
import { createTicket } from "../ludo/matchmaking-service";
import { DrizzleDeadlineStore, DrizzleMatchScheduler } from "./drizzle-scheduler";
import { DrizzleMatchTelemetry } from "./drizzle-telemetry";
import { DrizzleMatchMaintenance } from "./maintenance";
import { DrizzleNonceStore } from "./nonce-store";

/**
 * Runs the match service Drizzle adapters and migration 0018 against an isolated PostgreSQL
 * database that already has the migration applied (CI applies every migration to a fresh
 * database first). Skipped unless MATCH_TEST_DATABASE_URL is set (never point it at a shared or
 * remote database).
 */
const url = process.env.MATCH_TEST_DATABASE_URL;
if (url) process.env.DATABASE_URL = url;
const suite = describe.skipIf(!url);

const suffix = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const NOW = Date.parse("2026-12-16T12:00:00.000Z");

suite("match service adapters on PostgreSQL", () => {
  it("upserts, versions and clears deadlines in the caller's transaction", async () => {
    const gameId = `g-${suffix()}`;
    const scheduler = new DrizzleMatchScheduler();
    const store = new DrizzleDeadlineStore();
    const key = { gameId, kind: "match" as const, id: "m1" };
    await db.transaction((tx) =>
      scheduler.upsert(tx, { ...key, dueAt: new Date(NOW).toISOString(), version: 1 }),
    );
    expect(await store.find(key)).toEqual({
      ...key,
      dueAt: new Date(NOW).toISOString(),
      version: 1,
    });
    await db.transaction((tx) =>
      scheduler.upsert(tx, { ...key, dueAt: new Date(NOW + 5_000).toISOString(), version: 2 }),
    );
    expect(await store.find(key)).toMatchObject({
      version: 2,
      dueAt: new Date(NOW + 5_000).toISOString(),
    });

    // A rolled back transaction leaves no deadline behind.
    await expect(
      db.transaction(async (tx) => {
        await scheduler.upsert(tx, {
          ...key,
          id: "m2",
          dueAt: new Date(NOW).toISOString(),
          version: 1,
        });
        throw new Error("rollback");
      }),
    ).rejects.toThrow("rollback");
    expect(await store.find({ ...key, id: "m2" })).toBeNull();

    await db.transaction((tx) => scheduler.clear(tx, key));
    expect(await store.find(key)).toBeNull();
  });

  it("never moves a deadline's version backwards, on replace or on clear", async () => {
    const gameId = `g-${suffix()}`;
    const scheduler = new DrizzleMatchScheduler();
    const store = new DrizzleDeadlineStore();
    const key = { gameId, kind: "match" as const, id: "m1" };
    const at = (offset: number) => new Date(NOW + offset).toISOString();
    await db.transaction((tx) => scheduler.upsert(tx, { ...key, dueAt: at(3_000), version: 3 }));
    // A late writer with an older version changes nothing.
    await store.apply(key, { ...key, dueAt: at(1_000), version: 2 }, 1);
    expect(await store.find(key)).toEqual({ ...key, dueAt: at(3_000), version: 3 });
    await store.apply(key, null, 1);
    expect(await store.find(key)).toEqual({ ...key, dueAt: at(3_000), version: 3 });
    // The same or a newer version is accepted, and a clear for the observed version removes it.
    await store.apply(key, { ...key, dueAt: at(4_000), version: 3 }, 3);
    expect(await store.find(key)).toEqual({ ...key, dueAt: at(4_000), version: 3 });
    await store.apply(key, null, 3);
    expect(await store.find(key)).toBeNull();
  });

  it("claims overdue rows once each, oldest first, even when sweepers race", async () => {
    const gameId = `g-${suffix()}`;
    const store = new DrizzleDeadlineStore();
    const scheduler = new DrizzleMatchScheduler();
    await db.transaction(async (tx) => {
      for (let i = 0; i < 6; i++) {
        await scheduler.upsert(tx, {
          gameId,
          kind: "match",
          id: `m${i}`,
          dueAt: new Date(NOW - 60_000 - i * 1_000).toISOString(),
          version: 1,
        });
      }
      await scheduler.upsert(tx, {
        gameId,
        kind: "match",
        id: "fresh",
        dueAt: new Date(NOW - 1_000).toISOString(),
        version: 1,
      });
    });
    const options = { nowMs: NOW, overdueMs: 5_000, leaseMs: 30_000, gameIds: [gameId] };
    const claims = await Promise.all(Array.from({ length: 8 }, () => store.claimOverdue(options)));
    const claimed = claims.filter((claim) => claim !== null);
    expect(new Set(claimed.map((claim) => claim.ref.id)).size).toBe(claimed.length);
    expect(claimed.map((claim) => claim.ref.id).sort()).toEqual([
      "m0",
      "m1",
      "m2",
      "m3",
      "m4",
      "m5",
    ]);
    // Claimed rows carry the lease; another sweeper finds nothing; the fresh row stays untouched.
    expect(await store.claimOverdue(options)).toBeNull();
    expect(await store.find({ gameId, kind: "match", id: "m0" })).toMatchObject({
      dueAt: new Date(NOW + 30_000).toISOString(),
    });
    // A game that is not registered is never claimed.
    expect(await store.claimOverdue({ ...options, gameIds: [] })).toBeNull();
    await db.delete(matchDeadlines).where(eq(matchDeadlines.gameId, gameId));
  });

  it("installs the NOTIFY trigger on match_deadlines", async () => {
    const rows = await db.execute(
      sql`select t.tgname as name, p.proname as fn
          from pg_trigger t join pg_proc p on p.oid = t.tgfoid
          where t.tgrelid = 'match_deadlines'::regclass and not t.tgisinternal`,
    );
    expect([...rows]).toEqual([{ name: "match_deadlines_notify", fn: "match_deadline_notify" }]);
  });

  it("fires the NOTIFY trigger on insert, update and delete", async () => {
    const rows = await db.execute(
      sql`select pg_get_triggerdef(t.oid) as def
          from pg_trigger t
          where t.tgrelid = 'match_deadlines'::regclass and t.tgname = 'match_deadlines_notify'`,
    );
    const definition = String([...rows][0]?.def);
    // pg_get_triggerdef normalises the event order, so assert each event on its own.
    for (const event of ["INSERT", "UPDATE", "DELETE"]) {
      expect(definition).toMatch(new RegExp(`\\b${event}\\b`));
    }
    expect(definition).toContain("FOR EACH ROW");
  });

  it("claims a nonce once across instances and reclaims it after it expires", async () => {
    const stores = [new DrizzleNonceStore(), new DrizzleNonceStore()];
    const nonce = suffix().padEnd(32, "0").slice(0, 32);
    const first = await stores[0]?.claim(nonce, NOW);
    const replay = await stores[1]?.claim(nonce, NOW + 1_000);
    expect([first, replay]).toEqual([true, false]);
    const racing = `${suffix()}${"f".repeat(32)}`.slice(0, 32);
    const results = await Promise.all(
      Array.from({ length: 6 }, (_, i) => stores[i % 2]?.claim(racing, NOW)),
    );
    expect(results.filter(Boolean)).toHaveLength(1);
    // Past the TTL the nonce is outside the skew window, so it is free again.
    expect(await stores[0]?.claim(nonce, NOW + 10 * 60_000)).toBe(true);
    await db.delete(matchRequestNonces).where(inArray(matchRequestNonces.nonce, [nonce, racing]));
  });

  it("writes telemetry without ever failing the caller's transaction", async () => {
    const telemetry = new DrizzleMatchTelemetry();
    const gameId = `g-${suffix()}`;
    await telemetry.record(null, {
      event: "bot_filled",
      gameId,
      matchId: "m1",
      subjectKind: "bot",
      valueMs: 1234.6,
      meta: { queue: "free" },
    });
    await db.transaction(async (tx) => {
      // The CHECK constraint rejects this row; the savepoint absorbs it and the outer transaction lives on.
      await telemetry.record(tx, {
        event: "matched",
        gameId,
        subjectKind: "robot" as never,
      });
      await telemetry.record(tx, {
        event: "match_started",
        gameId,
        matchId: "m1",
        subjectKind: "human",
      });
    });
    const rows = await db.select().from(matchTelemetry).where(eq(matchTelemetry.gameId, gameId));
    expect(rows.map((row) => row.event).sort()).toEqual(["bot_filled", "match_started"]);
    expect(rows.find((row) => row.event === "bot_filled")).toMatchObject({
      subjectKind: "bot",
      valueMs: 1235,
      meta: { queue: "free" },
    });
    await db.delete(matchTelemetry).where(eq(matchTelemetry.gameId, gameId));
  });

  it("prunes telemetry past retention and expired nonces", async () => {
    const maintenance = new DrizzleMatchMaintenance();
    const gameId = `g-${suffix()}`;
    const old = new Date(Date.now() - 100 * 24 * 60 * 60 * 1000);
    await db.insert(matchTelemetry).values([
      { gameId, event: "matched", subjectKind: "human", createdAt: old },
      { gameId, event: "matched", subjectKind: "human" },
    ]);
    expect(
      await maintenance.pruneTelemetry(new Date(Date.now() - 90 * 24 * 60 * 60 * 1000)),
    ).toBeGreaterThanOrEqual(1);
    const left = await db.select().from(matchTelemetry).where(eq(matchTelemetry.gameId, gameId));
    expect(left).toHaveLength(1);
    await db.delete(matchTelemetry).where(eq(matchTelemetry.gameId, gameId));

    const nonce = `${suffix()}${"e".repeat(32)}`.slice(0, 32);
    await db.insert(matchRequestNonces).values({ nonce, expiresAt: new Date(Date.now() - 1_000) });
    expect(await maintenance.pruneNonces(new Date())).toBeGreaterThanOrEqual(1);
    expect(
      await db.select().from(matchRequestNonces).where(eq(matchRequestNonces.nonce, nonce)),
    ).toEqual([]);
  });
});

suite("Ludo searching-ticket uniqueness (migration 0018)", () => {
  const ticket = (
    environment: string,
    subject: string,
    id: string,
    status = "searching",
    ageMs = 0,
  ) => ({
    appId: "ludo",
    environment,
    ticketId: id,
    subject,
    mode: "classic",
    seatTarget: 2,
    status,
    createdAt: new Date(Date.now() - ageMs),
    expiresAt: new Date(Date.now() + 60_000),
  });

  it("rejects a second searching ticket for the same player and environment", async () => {
    const environment = `env-${suffix()}`;
    await db.insert(ludoMatchmakingTickets).values(ticket(environment, "uid-1", "t1"));
    await expect(
      db.insert(ludoMatchmakingTickets).values(ticket(environment, "uid-1", "t2")),
    ).rejects.toThrow();
    // A finished ticket does not count, and another player or environment is unaffected.
    await db.insert(ludoMatchmakingTickets).values(ticket(environment, "uid-1", "t3", "cancelled"));
    await db.insert(ludoMatchmakingTickets).values(ticket(environment, "uid-2", "t4"));
    await db.insert(ludoMatchmakingTickets).values(ticket(`${environment}-b`, "uid-1", "t5"));
    await db
      .delete(ludoMatchmakingTickets)
      .where(inArray(ludoMatchmakingTickets.environment, [environment, `${environment}-b`]));
  });

  it("the migration's dedupe keeps only each player's newest searching ticket", async () => {
    const file = readFileSync(
      fileURLToPath(new URL("../../../../db/migrations/0018_match_service.sql", import.meta.url)),
      "utf8",
    );
    const statements = file.split("--> statement-breakpoint").map((part) => part.trim());
    const dedupe = statements.find((part) => part.includes('UPDATE "ludo_matchmaking_tickets"'));
    const createIndex = statements.find((part) =>
      part.includes('CREATE UNIQUE INDEX "ludo_matchmaking_tickets_searching_subject_unique"'),
    );
    expect(dedupe).toBeTruthy();
    expect(createIndex).toBeTruthy();
    const environment = `env-${suffix()}`;
    const rollback = new Error("rollback");
    // Rebuild the pre-migration state (no unique index, duplicates present), run the migration's
    // statements, check the outcome, then roll everything back.
    await expect(
      db.transaction(async (tx) => {
        await tx.execute(sql`drop index "ludo_matchmaking_tickets_searching_subject_unique"`);
        await tx
          .insert(ludoMatchmakingTickets)
          .values([
            ticket(environment, "uid-1", "old", "searching", 3_000),
            ticket(environment, "uid-1", "mid", "searching", 2_000),
            ticket(environment, "uid-1", "new", "searching", 1_000),
            ticket(environment, "uid-2", "solo", "searching", 1_500),
          ]);
        await tx.execute(sql.raw((dedupe as string).replace(/--[^\n]*\n/g, "").replace(/;$/, "")));
        await tx.execute(sql.raw((createIndex as string).replace(/;$/, "")));
        const rows = await tx
          .select({ id: ludoMatchmakingTickets.ticketId, status: ludoMatchmakingTickets.status })
          .from(ludoMatchmakingTickets)
          .where(eq(ludoMatchmakingTickets.environment, environment));
        expect(Object.fromEntries(rows.map((row) => [row.id, row.status]))).toEqual({
          old: "cancelled",
          mid: "cancelled",
          new: "searching",
          solo: "searching",
        });
        throw rollback;
      }),
    ).rejects.toBe(rollback);
  });
});

suite("Ludo one searching ticket per subject (epic 33)", () => {
  const searching = async (store: DrizzleLudoStore, subject: string) =>
    store.read("debug", async (state) =>
      state.matchmakingTickets.filter((t) => t.subject === subject && t.status === "searching"),
    );

  it("supersedes the player's older searching ticket when another search is created", async () => {
    const store = new DrizzleLudoStore();
    const subject = `pg-ticket-${suffix()}`;
    await createTicket(store, "debug", {
      subject,
      mode: "classic",
      seatTarget: 2,
      idempotencyKey: `${subject}-a`,
    });
    const second = await createTicket(store, "debug", {
      subject,
      mode: "classic",
      seatTarget: 4,
      idempotencyKey: `${subject}-b`,
    });
    const live = await searching(store, subject);
    expect(live.map((t) => t.ticketId)).toEqual([second.ticket.ticketId]);
  });

  it("reports two racing creates as a conflict, never as an outage", async () => {
    const store = new DrizzleLudoStore();
    const subject = `pg-race-${suffix()}`;
    const results = await Promise.allSettled(
      [2, 4].map((seatTarget) =>
        createTicket(store, "debug", {
          subject,
          mode: "classic",
          seatTarget: seatTarget as 2 | 4,
          idempotencyKey: `${subject}-${seatTarget}`,
        }),
      ),
    );
    for (const result of results) {
      if (result.status === "rejected") {
        expect(result.reason).toBeInstanceOf(LudoTicketConflictError);
      }
    }
    expect(results.some((result) => result.status === "fulfilled")).toBe(true);
    expect(await searching(store, subject)).toHaveLength(1);
  });
});
