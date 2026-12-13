import { emptySave, mergeSaves, type Save, validateSave } from "@web-games/merge-trails-core";
import { describe, expect, it } from "vitest";
import { mergeTrailsSave } from "../src/online/merge";

const withLevels = (stars: Record<number, [number, number, number]>, base = emptySave()): Save => ({
  ...base,
  levels: base.levels.map((level, i) => {
    const entry = stars[i + 1];
    return entry ? { stars: entry[0], bestMoves: entry[1], bestScore: entry[2] } : level;
  }),
});

const daily = (lastDate: string, lastScore: number, played: number, streak: number): Save => ({
  ...emptySave(),
  daily: { lastDate, lastScore, bestScore: lastScore, played, streak },
});

describe("mergeTrailsSave", () => {
  it("keeps this device when both saves are the same", () => {
    expect(mergeTrailsSave(emptySave(), emptySave())).toEqual({ choice: "local" });
  });

  it("keeps the side that already has everything", () => {
    const more = withLevels({ 1: [3, 20, 900], 2: [2, 31, 700] });
    const less = withLevels({ 1: [2, 25, 800] });
    expect(mergeTrailsSave(more, less)).toEqual({ choice: "local" });
    expect(mergeTrailsSave(less, more)).toEqual({ choice: "server" });
    expect(mergeTrailsSave(emptySave(), more)).toEqual({ choice: "server" });
  });

  it("unions progress that each side only partly has", () => {
    const local = withLevels({ 1: [3, 30, 500], 2: [1, 40, 300] });
    const server = withLevels({ 1: [2, 22, 800], 3: [2, 35, 600] });
    const result = mergeTrailsSave(local, server);
    expect(result.choice).toBe("merged");
    if (result.choice !== "merged") return;
    // Best stars, fewest moves and best score of every level; level 3 unlocked from the cloud.
    expect(result.save.levels.slice(0, 3)).toEqual([
      { stars: 3, bestMoves: 22, bestScore: 800 },
      { stars: 1, bestMoves: 40, bestScore: 300 },
      { stars: 2, bestMoves: 35, bestScore: 600 },
    ]);
    expect(validateSave(result.save).ok).toBe(true);
    // The merge is stable: both sides agree afterwards.
    expect(mergeTrailsSave(result.save, local)).toEqual({ choice: "local" });
    expect(mergeTrailsSave(server, result.save)).toEqual({ choice: "server" });
  });

  it("takes the better endless record and the later daily", () => {
    const a: Save = { ...emptySave(), endless: { bestScore: 5000, bestTier: 7, games: 4 } };
    const b: Save = {
      ...daily("2026-12-12", 640, 3, 3),
      endless: { bestScore: 9000, bestTier: 6, games: 2 },
    };
    const result = mergeTrailsSave(a, b);
    expect(result.choice).toBe("merged");
    if (result.choice !== "merged") return;
    expect(result.save.endless).toEqual({ bestScore: 9000, bestTier: 7, games: 4 });
    expect(result.save.daily).toMatchObject({ lastDate: "2026-12-12", played: 3, streak: 3 });
  });

  it("never lowers a same-day daily score or streak, whichever side has it", () => {
    const a = daily("2026-12-13", 900, 5, 2);
    const b = daily("2026-12-13", 400, 4, 4);
    for (const [local, server] of [
      [a, b],
      [b, a],
    ] as const) {
      const result = mergeTrailsSave(local, server);
      expect(result.choice).toBe("merged");
      if (result.choice !== "merged") return;
      expect(result.save.daily).toMatchObject({
        lastDate: "2026-12-13",
        lastScore: 900,
        bestScore: 900,
        played: 5,
        streak: 4,
      });
    }
  });

  it("is the core union when the days differ and never asks the player", () => {
    const a = daily("2026-12-10", 100, 1, 1);
    const b = daily("2026-12-13", 200, 2, 2);
    const result = mergeTrailsSave(a, b);
    expect(result).toEqual({ choice: "server" });
    expect(mergeSaves(a, b).daily.lastDate).toBe("2026-12-13");
    for (const pair of [
      [a, b],
      [b, a],
      [emptySave(), a],
    ] as const) {
      expect(mergeTrailsSave(pair[0], pair[1]).choice).not.toBe("ask");
    }
  });
});
