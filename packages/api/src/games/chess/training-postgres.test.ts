import { chessTrainingDaily, db, eq } from "@repo/db";
import { describe, expect, it } from "vitest";
import { DrizzleChessStore } from "./drizzle-store";
import { harness, seededRandom } from "./test-helpers";
import { trainingScenarios } from "./training-scenarios";

/**
 * The Daily memory challenge against an isolated PostgreSQL database with migration 0016
 * applied. Skipped unless CHESS_TEST_DATABASE_URL is set (never point it at a shared or
 * remote database).
 */
const url = process.env.CHESS_TEST_DATABASE_URL;
if (url) process.env.DATABASE_URL = url;
const suite = describe.skipIf(!url);

const runRandom = () => seededRandom((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) | 0);
const suffix = () => Math.random().toString(36).slice(2, 7);

suite("Daily memory challenge on PostgreSQL", () => {
  trainingScenarios(() => harness({ store: new DrizzleChessStore(), random: runRandom() }), suffix);

  it("enforces one row per player and day and a 0-100 accuracy at the database", async () => {
    const uid = `db-${suffix()}${suffix()}`;
    const row = { uid, date: "2099-01-01", generatorVersion: 1, accuracy: 50, durationMs: 5_000 };
    await db.insert(chessTrainingDaily).values({ ...row, placement: "8/8/8/8/8/8/8/8" });
    await expect(
      db.insert(chessTrainingDaily).values({ ...row, placement: "8/8/8/8/8/8/8/8" }),
    ).rejects.toThrow();
    await expect(
      db
        .insert(chessTrainingDaily)
        .values({ ...row, date: "2099-01-02", accuracy: 101, placement: "8/8/8/8/8/8/8/8" }),
    ).rejects.toThrow();
    await db.delete(chessTrainingDaily).where(eq(chessTrainingDaily.uid, uid));
  });
});
