import { describe, expect, it } from "vitest";
import { CARD_BACKS, TABLE_THEMES } from "../src/economy";
import {
  ALL_UNLOCKS,
  dealStarCount,
  newlyReached,
  nextUnlock,
  recordWinStars,
  starsForWin,
  totalStars,
  unlockedCosmetics,
  unlocksReached,
} from "../src/progress/stars";
import { emptyStats, recordGame, statsForVariant, winRate } from "../src/progress/stats";
import { defaultOptions, klondikeOptions, spiderOptions } from "../src/types";

describe("stars", () => {
  it("awards 3, 2 and 1 stars by hints used", () => {
    expect([0, 1, 2, 3, 9].map(starsForWin)).toEqual([3, 2, 2, 1, 1]);
  });

  it("counts only the first win of a deal", () => {
    let stars = recordWinStars({}, "klondike-d1:5", 4);
    expect(stars["klondike-d1:5"]).toBe(1);
    stars = recordWinStars(stars, "klondike-d1:5", 0);
    expect(stars["klondike-d1:5"]).toBe(1);
    stars = recordWinStars(stars, "freecell:5", 0);
    expect(totalStars(stars)).toBe(4);
    expect(dealStarCount(stars, "freecell:5")).toBe(3);
    expect(dealStarCount(stars, "missing")).toBe(0);
  });

  it("clamps junk star values when totalling", () => {
    expect(totalStars({ a: 9, b: -3, c: Number.NaN, d: 2 })).toBe(5);
  });

  it("unlocks cosmetics at the documented thresholds", () => {
    expect(unlockedCosmetics(0).backs.map((entry) => entry.id)).toEqual(["brass-lattice"]);
    expect(unlockedCosmetics(0).tables.map((entry) => entry.id)).toEqual([
      "lamplit-teal",
      "paper-day",
    ]);
    expect(unlockedCosmetics(30).backs.map((entry) => entry.name)).toEqual([
      "Brass Lattice",
      "Moth Wing",
      "Tidepool",
    ]);
    expect(unlockedCosmetics(1000).tables).toHaveLength(TABLE_THEMES.length);
    expect(unlockedCosmetics(1000).backs).toHaveLength(CARD_BACKS.length);
  });

  it("finds the next unlock and what a win just opened", () => {
    expect(nextUnlock(0)).toMatchObject({ stars: 10, remaining: 10, kind: "back" });
    expect(nextUnlock(99)?.stars).toBe(100);
    expect(nextUnlock(100)).toBeNull();
    expect(newlyReached(8, 11).map((unlock) => unlock.id)).toEqual(["moth-wing"]);
    expect(unlocksReached(15).map((unlock) => unlock.stars)).toEqual([10, 15]);
    expect(ALL_UNLOCKS.map((unlock) => unlock.stars)).toEqual(
      [...ALL_UNLOCKS.map((unlock) => unlock.stars)].sort((a, b) => a - b),
    );
  });
});

describe("stats", () => {
  const D1 = klondikeOptions(1);

  it("tracks plays, wins, win rate and streaks per option set", () => {
    let stats = recordGame({}, { options: D1, won: true, seconds: 100, moves: 90, score: 400 });
    stats = recordGame(stats, { options: D1, won: true, seconds: 80, moves: 120, score: 300 });
    stats = recordGame(stats, { options: D1, won: false, seconds: 10, moves: 5, score: 0 });
    stats = recordGame(stats, { options: D1, won: true, seconds: 200, moves: 70, score: 650 });
    const row = stats["klondike-d1"] ?? emptyStats();
    expect(row).toMatchObject({
      played: 4,
      won: 3,
      currentStreak: 1,
      bestStreak: 2,
      bestSeconds: 80,
      fewestMoves: 70,
      bestScore: 650,
    });
    expect(winRate(row)).toBe(75);
    expect(winRate(emptyStats())).toBe(0);
  });

  it("keeps draw one and draw three separate and merges them per variant", () => {
    let stats = recordGame({}, { options: D1, won: true, seconds: 50, moves: 60, score: 100 });
    stats = recordGame(stats, {
      options: klondikeOptions(3),
      won: true,
      seconds: 40,
      moves: 90,
      score: 200,
    });
    stats = recordGame(stats, {
      options: spiderOptions(2),
      won: false,
      seconds: 9,
      moves: 9,
      score: 9,
    });
    expect(Object.keys(stats).sort()).toEqual(["klondike-d1", "klondike-d3", "spider-s2"]);
    const klondike = statsForVariant(stats, "klondike");
    expect(klondike).toMatchObject({
      played: 2,
      won: 2,
      bestSeconds: 40,
      fewestMoves: 60,
      bestScore: 200,
    });
    expect(statsForVariant(stats, "freecell")).toEqual(emptyStats());
  });

  it("does not record non-positive times and moves as bests", () => {
    const stats = recordGame(
      {},
      { options: defaultOptions("freecell"), won: true, seconds: 0, moves: 0, score: 0 },
    );
    expect(stats.freecell).toMatchObject({ bestSeconds: null, fewestMoves: null, bestScore: 0 });
  });

  it("a loss resets the current streak but keeps the best", () => {
    let stats = recordGame({}, { options: D1, won: true, seconds: 1, moves: 1, score: 1 });
    stats = recordGame(stats, { options: D1, won: false, seconds: 1, moves: 1, score: 1 });
    expect(stats["klondike-d1"]).toMatchObject({ currentStreak: 0, bestStreak: 1 });
  });
});
