import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { db, eq, solitaireDailyResults, solitairePlayers, solitaireSaves, sql } from "@repo/db";
import { SAVE_VERSION } from "@web-games/solitaire-core";
import { beforeAll, describe, expect, it } from "vitest";
import { DrizzleSolitaireStore } from "./drizzle-store";
import { build, dailySolution, NOW, result, sampleSave, TODAY, YESTERDAY } from "./test-helpers";

/**
 * The Drizzle store, the migration and the routes against an isolated PostgreSQL database.
 * Skipped unless SOLITAIRE_TEST_DATABASE_URL is set; it must point at a throwaway database on
 * localhost (the suite empties the three Solitaire tables and refuses any other host).
 */
const url = process.env.SOLITAIRE_TEST_DATABASE_URL;
if (url) {
  const host = new URL(url).hostname;
  if (host !== "localhost" && host !== "127.0.0.1") {
    throw new Error(`SOLITAIRE_TEST_DATABASE_URL must be a local database, got ${host}`);
  }
  process.env.DATABASE_URL = url;
}
const suite = describe.skipIf(!url);

const migrationPath = resolve(__dirname, "../../../../db/migrations/0015_solitaire_online.sql");

async function applyMigration() {
  const exists = await db.execute(sql`select to_regclass('solitaire_players') as t`);
  if ((exists[0] as { t: string | null }).t) return;
  for (const statement of readFileSync(migrationPath, "utf8").split("--> statement-breakpoint")) {
    await db.execute(sql.raw(statement));
  }
}

const counts = async (uid: string) => ({
  players: (await db.select().from(solitairePlayers).where(eq(solitairePlayers.uid, uid))).length,
  saves: (await db.select().from(solitaireSaves).where(eq(solitaireSaves.uid, uid))).length,
  results: (await db.select().from(solitaireDailyResults).where(eq(solitaireDailyResults.uid, uid)))
    .length,
});

suite("Solitaire online on PostgreSQL", () => {
  beforeAll(async () => {
    await applyMigration();
    await db.delete(solitaireDailyResults);
    await db.delete(solitaireSaves);
    await db.delete(solitairePlayers);
  });

  it("compare-and-set saves: one concurrent writer wins, the other gets 409 with the server copy", async () => {
    const h = build(new DrizzleSolitaireStore());
    const body = (baseRevision: number, sound: boolean) => ({
      baseRevision,
      schemaVersion: SAVE_VERSION,
      payload: sampleSave({ sound }),
    });
    expect((await h.call("pg-save", "PUT", "/save", body(0, true))).json.save.revision).toBe(1);
    const [a, b] = await Promise.all([
      h.call("pg-save", "PUT", "/save", body(1, false)),
      h.call("pg-save", "PUT", "/save", body(1, true)),
    ]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
    const loser = a.status === 409 ? a : b;
    expect(loser.json.server.revision).toBe(2);
    const initial = await Promise.all([
      h.call("pg-first", "PUT", "/save", body(0, true)),
      h.call("pg-first", "PUT", "/save", body(0, false)),
    ]);
    expect(initial.map((r) => r.status).sort()).toEqual([200, 409]);
    const stored = await h.call("pg-save", "GET", "/save");
    expect(stored.json.save.revision).toBe(2);
    expect(stored.json.save.schemaVersion).toBe(SAVE_VERSION);
    expect(typeof stored.json.save.payload.settings.sound).toBe("boolean");
  });

  it("stores a validated daily result once and answers a repeat with 409", async () => {
    const h = build(new DrizzleSolitaireStore());
    const body = {
      date: TODAY,
      variant: "klondike",
      moves: dailySolution("klondike", TODAY),
      timeMs: 90_000,
    };
    const [a, b] = await Promise.all([
      h.call("pg-daily", "POST", "/daily/result", body),
      h.call("pg-daily", "POST", "/daily/result", body),
    ]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);
    const rows = await db
      .select()
      .from(solitaireDailyResults)
      .where(eq(solitaireDailyResults.uid, "pg-daily"));
    expect(rows).toHaveLength(1);
    expect(rows[0]?.moveList).toBe(dailySolution("klondike", TODAY));
  });

  it("ranks by moves, time and submission order, with the caller's rank outside the top", async () => {
    const store = new DrizzleSolitaireStore();
    const h = build(store);
    const at = (s: number) => new Date(NOW + s * 1000);
    const rows = [
      ["lb-ann", 120, 100_000, 1],
      ["lb-bob", 90, 300_000, 2],
      ["lb-cy", 90, 200_000, 3],
      ["lb-di", 90, 200_000, 1],
      ["lb-ed", 150, 50_000, 4],
    ] as const;
    for (const [uid, moves, timeMs, s] of rows) {
      await store.insertPlayerIfMissing({
        uid,
        displayName: uid.slice(3),
        createdAt: at(0),
        updatedAt: at(0),
      });
      await store.insertDailyResult(
        result(uid, moves, timeMs, { variant: "freecell", date: YESTERDAY, createdAt: at(s) }),
      );
    }
    const board = await h.call(
      "lb-ed",
      "GET",
      `/daily/leaderboard?variant=freecell&date=${YESTERDAY}&limit=3`,
    );
    expect(board.json.entries.map((e: any) => e.displayName)).toEqual(["di", "cy", "bob"]);
    expect(board.json.total).toBe(5);
    expect(board.json.you).toMatchObject({ rank: 5, displayName: "ed" });
    const mid = await h.call(
      "lb-ann",
      "GET",
      `/daily/leaderboard?variant=freecell&date=${YESTERDAY}`,
    );
    expect(mid.json.you.rank).toBe(4);
    expect(mid.json.entries.map((e: any) => e.you)).toEqual([false, false, false, true, false]);
    expect((await h.call("lb-ann", "GET", "/daily/leaderboard?variant=klondike")).json.total).toBe(
      1,
    );
  });

  it("deletes every Solitaire row of the caller and keeps everyone else's", async () => {
    const h = build(new DrizzleSolitaireStore());
    for (const uid of ["pg-del", "pg-keep"]) {
      await h.call(uid, "PUT", "/profile", { displayName: `Name ${uid.slice(3)}` });
      await h.call(uid, "PUT", "/save", {
        baseRevision: 0,
        schemaVersion: SAVE_VERSION,
        payload: sampleSave(),
      });
      for (const variant of ["spider", "freecell"] as const) {
        const res = await h.call(uid, "POST", "/daily/result", {
          date: TODAY,
          variant,
          moves: dailySolution(variant, TODAY),
          timeMs: 90_000,
        });
        expect(res.status).toBe(201);
      }
    }
    expect(await counts("pg-del")).toEqual({ players: 1, saves: 1, results: 2 });
    const res = await h.call("pg-del", "DELETE", "/account");
    expect(res.status).toBe(200);
    expect(await counts("pg-del")).toEqual({ players: 0, saves: 0, results: 0 });
    expect(await counts("pg-keep")).toEqual({ players: 1, saves: 1, results: 2 });
    expect((await h.call("pg-del", "DELETE", "/account")).status).toBe(200);
  });

  it("enforces the table constraints", async () => {
    const fails = async (run: () => PromiseLike<unknown>) => {
      await expect((async () => run())()).rejects.toThrow();
    };
    await fails(() =>
      db
        .insert(solitaireSaves)
        .values({ uid: "pg-bad", schemaVersion: 2, payload: {}, revision: 0 }),
    );
    await fails(() =>
      db.insert(solitaireDailyResults).values({
        uid: "pg-bad",
        date: TODAY,
        variant: "klondike",
        seed: 4_000_000_000,
        moves: 0,
        timeMs: 1,
        score: 0,
        moveList: "AAA",
      }),
    );
    await db.insert(solitaireDailyResults).values({
      uid: "pg-big-seed",
      date: TODAY,
      variant: "klondike",
      seed: 4_000_000_000,
      moves: 5,
      timeMs: 1,
      score: 0,
      moveList: "AAA",
    });
    const [row] = await db
      .select()
      .from(solitaireDailyResults)
      .where(eq(solitaireDailyResults.uid, "pg-big-seed"));
    expect(row?.seed).toBe(4_000_000_000);
  });
});
