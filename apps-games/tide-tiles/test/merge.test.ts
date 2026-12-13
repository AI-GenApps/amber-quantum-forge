import { saveDigest } from "@web-games/arcade-online";
import {
  core,
  emptySave,
  encodeMoves,
  MAX_DAILY_ENTRIES,
  type Save,
} from "@web-games/tide-tiles-core";
import { describe, expect, it } from "vitest";
import { combine, mergeSaves, newerRun, progressOf, summarize } from "../src/online/merge";

const save = (patch: Partial<Save> = {}): Save => ({ ...emptySave(), ...patch });
const run = (seed: number, count: number) => ({
  seed,
  moves: encodeMoves(Array.from({ length: count }, () => 0 as const)),
});

describe("mergeSaves", () => {
  it("identical saves keep this device", () => {
    expect(mergeSaves(save({ bestScore: 5 }), save({ bestScore: 5 }))).toEqual({ choice: "local" });
  });

  it("a local save that already holds everything stays local", () => {
    const local = save({
      bestScore: 900,
      bestTier: 8,
      gamesPlayed: 9,
      daily: { "2026-12-12": 40 },
    });
    const server = save({
      bestScore: 100,
      bestTier: 5,
      gamesPlayed: 2,
      daily: { "2026-12-12": 40 },
    });
    expect(mergeSaves(local, server)).toEqual({ choice: "local" });
  });

  it("a cloud save that already holds everything is taken", () => {
    const server = save({ bestScore: 900, gamesPlayed: 9, totalSwipes: 400 });
    expect(mergeSaves(save({ bestScore: 10, gamesPlayed: 1 }), server)).toEqual({
      choice: "server",
    });
  });

  it("keeps the max best score and tier, and the larger counters", () => {
    const local = save({ bestScore: 900, bestTier: 6, gamesPlayed: 3, totalSwipes: 100 });
    const server = save({ bestScore: 400, bestTier: 9, gamesPlayed: 7, totalSwipes: 60 });
    const result = mergeSaves(local, server);
    expect(result.choice).toBe("merged");
    if (result.choice !== "merged") return;
    expect(result.save).toMatchObject({
      bestScore: 900,
      bestTier: 9,
      gamesPlayed: 7,
      totalSwipes: 100,
    });
  });

  it("unites the banked daily days and keeps the higher score of a shared day", () => {
    const local = save({ daily: { "2026-12-10": 50, "2026-12-12": 70 } });
    const server = save({ daily: { "2026-12-11": 60, "2026-12-12": 90 } });
    const merged = combine(local, server);
    expect(merged.daily).toEqual({ "2026-12-12": 90, "2026-12-11": 60, "2026-12-10": 50 });
    expect(Object.keys(merged.daily)).toEqual(["2026-12-12", "2026-12-11", "2026-12-10"]);
  });

  it("keeps at most MAX_DAILY_ENTRIES newest days", () => {
    const days = (from: number, count: number): Record<string, number> =>
      Object.fromEntries(
        Array.from({ length: count }, (_, i) => [
          `2026-01-${String(from + i).padStart(2, "0")}`,
          1,
        ]),
      );
    const merged = combine(save({ daily: days(1, 28) }), save({ daily: { "2025-12-31": 5 } }));
    expect(Object.keys(merged.daily).length).toBeLessThanOrEqual(MAX_DAILY_ENTRIES);
    expect(merged.daily["2025-12-31"]).toBe(5);
  });

  it("is symmetric for the numbers and always a valid core save", () => {
    const a = save({ bestScore: 10, bestTier: 3, gamesPlayed: 4, daily: { "2026-12-01": 3 } });
    const b = save({ bestScore: 20, bestTier: 2, gamesPlayed: 1, daily: { "2026-12-02": 4 } });
    const ab = combine(a, b);
    const ba = combine(b, a);
    expect({ ...ab, run: null }).toEqual({ ...ba, run: null });
    expect(core.validateSave(ab).ok).toBe(true);
    const again = core.validateSave(JSON.parse(JSON.stringify(ab)));
    expect(again.ok && saveDigest(again.value)).toBe(saveDigest(ab));
  });

  it("an empty save loses to any progress and never asks", () => {
    const progress = save({ bestScore: 64, gamesPlayed: 1, totalSwipes: 20 });
    expect(mergeSaves(emptySave(), progress)).toEqual({ choice: "server" });
    expect(mergeSaves(progress, emptySave())).toEqual({ choice: "local" });
  });
});

describe("newer in-progress run", () => {
  it("the save with more played games has the later run (an older run is already over there)", () => {
    const local = save({ gamesPlayed: 2, run: run(1, 30) });
    const server = save({ gamesPlayed: 3, run: null });
    expect(newerRun(local, server)).toBeNull();
    expect(newerRun(server, local)).toBeNull();
    const withRun = save({ gamesPlayed: 3, run: run(2, 4) });
    expect(newerRun(local, withRun)).toEqual(run(2, 4));
  });

  it("with the same games played the run with more swipes wins, ties keep this device", () => {
    const short = save({ gamesPlayed: 2, run: run(1, 3) });
    const long = save({ gamesPlayed: 2, run: run(2, 9) });
    expect(newerRun(short, long)).toEqual(run(2, 9));
    expect(newerRun(long, short)).toEqual(run(2, 9));
    const tie = save({ gamesPlayed: 2, run: run(3, 3) });
    expect(newerRun(short, tie)).toEqual(run(1, 3));
  });

  it("a run on one side only is kept when the games played are equal", () => {
    const withRun = save({ gamesPlayed: 1, run: run(7, 5) });
    const without = save({ gamesPlayed: 1, run: null });
    expect(newerRun(withRun, without)).toEqual(run(7, 5));
    expect(newerRun(without, withRun)).toEqual(run(7, 5));
  });
});

describe("summaries", () => {
  it("progress grows with games played, then best score", () => {
    expect(progressOf(save({ gamesPlayed: 2 }))).toBeGreaterThan(
      progressOf(save({ bestScore: 5000 })),
    );
    expect(summarize(save({ gamesPlayed: 3, bestScore: 1234 }))).toBe("3 games, best 1,234");
  });
});
