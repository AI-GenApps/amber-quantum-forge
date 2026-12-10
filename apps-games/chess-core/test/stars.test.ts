import { describe, expect, it } from "vitest";
import { CHAPTERS } from "../src/content/chapters";
import { PUZZLES } from "../src/content/puzzles";
import type { ChapterId } from "../src/content/types";
import { BOARD_THEMES, MAX_STARS, PIECE_SETS } from "../src/economy";
import {
  ALL_UNLOCKS,
  bestStars,
  chapterSolved,
  chapterStars,
  chapterUnlocked,
  nextUnlock,
  puzzleStars,
  starsFor,
  totalStars,
  unlockedChapters,
  unlockedThemes,
  unlocksReached,
} from "../src/progress/stars";
import { emptyPuzzleResult, recordPuzzle } from "../src/progress/stats";

const withStars = (count: number): Record<string, { stars: number }> => {
  const results: Record<string, { stars: number }> = {};
  let left = count;
  for (const puzzle of PUZZLES) {
    const give = Math.min(3, left);
    if (give > 0) results[puzzle.id] = { stars: give };
    left -= give;
  }
  return results;
};

const attempt = (hints: number, shownSolution = false) => ({
  solved: true,
  hints,
  shownSolution,
  seconds: 20,
  wrongMoves: 0,
});

describe("starsFor", () => {
  it.each([
    [0, 3],
    [1, 2],
    [2, 1],
    [3, 1],
    [9, 1],
  ])("%i hints give %i stars", (hints, stars) => {
    expect(starsFor(hints)).toBe(stars);
  });

  it("counts Show solution as two or more hints", () => {
    expect(starsFor(0, true)).toBe(1);
    expect(starsFor(1, true)).toBe(1);
  });
});

describe("best-of semantics", () => {
  it("keeps the highest star count and never lowers it", () => {
    let results = recordPuzzle({}, "c1-01", attempt(2));
    expect(puzzleStars(results, "c1-01")).toBe(1);
    results = recordPuzzle(results, "c1-01", attempt(0));
    expect(puzzleStars(results, "c1-01")).toBe(3);
    results = recordPuzzle(results, "c1-01", attempt(1));
    results = recordPuzzle(results, "c1-01", attempt(0, true));
    expect(puzzleStars(results, "c1-01")).toBe(3);
  });

  it("bestStars clamps junk to the 0 to 3 range", () => {
    expect(bestStars(1, 2)).toBe(2);
    expect(bestStars(5, 2)).toBe(3);
    expect(bestStars(-4, Number.NaN)).toBe(0);
  });

  it("an unsolved puzzle has no stars", () => {
    expect(puzzleStars({ "c1-01": emptyPuzzleResult() }, "c1-01")).toBe(0);
    expect(puzzleStars({}, "c1-01")).toBe(0);
  });
});

describe("totals", () => {
  it("totals 180 when every puzzle has three stars", () => {
    expect(PUZZLES).toHaveLength(60);
    expect(totalStars(withStars(180))).toBe(180);
    expect(MAX_STARS).toBe(180);
  });

  it("ignores unknown puzzle ids and caps each puzzle at 3", () => {
    expect(totalStars({ "zz-99": { stars: 3 } })).toBe(0);
    expect(totalStars({ "c1-01": { stars: 99 } })).toBe(3);
    expect(totalStars({})).toBe(0);
  });

  it("totals stars and solved puzzles per chapter", () => {
    const results = { "c1-01": { stars: 3 }, "c1-02": { stars: 1 }, "c2-01": { stars: 2 } };
    expect(chapterStars(results, 1)).toBe(4);
    expect(chapterStars(results, 2)).toBe(2);
    expect(chapterSolved(results, 1)).toBe(2);
    expect(chapterSolved(results, 3)).toBe(0);
  });
});

describe("chapter unlocks", () => {
  const thresholds: Array<[ChapterId, number]> = [
    [1, 0],
    [2, 24],
    [3, 60],
    [4, 105],
  ];

  it.each(thresholds)("chapter %i unlocks exactly at %i stars", (chapter, stars) => {
    expect(chapterUnlocked(chapter, stars)).toBe(true);
    if (stars > 0) expect(chapterUnlocked(chapter, stars - 1)).toBe(false);
  });

  it("matches the chapter table values", () => {
    for (const chapter of CHAPTERS) {
      const threshold = thresholds.find(([id]) => id === chapter.id)?.[1];
      expect(chapter.unlockStars).toBe(threshold);
    }
  });

  it("lists unlocked chapters in order", () => {
    expect(unlockedChapters(0)).toEqual([1]);
    expect(unlockedChapters(23)).toEqual([1]);
    expect(unlockedChapters(24)).toEqual([1, 2]);
    expect(unlockedChapters(104)).toEqual([1, 2, 3]);
    expect(unlockedChapters(105)).toEqual([1, 2, 3, 4]);
  });

  it("keeps chapters unlocked when a replay does not lower stars", () => {
    let results = withStars(30);
    expect(chapterUnlocked(2, totalStars(results))).toBe(true);
    const id = PUZZLES[0]?.id ?? "";
    results = { ...results, ...recordPuzzle({}, id, attempt(5)) };
    expect(chapterUnlocked(2, totalStars(results))).toBe(true);
    const replayed = recordPuzzle(
      { [id]: { stars: 3, bestSeconds: 9, attempts: 1, wrongMoves: 0 } },
      id,
      attempt(5),
    );
    expect(replayed[id]?.stars).toBe(3);
  });
});

describe("cosmetic unlocks", () => {
  it("unlocks boards at 0, 12, 36 and 72 stars", () => {
    const at = (stars: number) => unlockedThemes(stars).boards.map((theme) => theme.stars);
    expect(at(0)).toEqual([0]);
    expect(at(11)).toEqual([0]);
    expect(at(12)).toEqual([0, 12]);
    expect(at(35)).toEqual([0, 12]);
    expect(at(36)).toEqual([0, 12, 36]);
    expect(at(71)).toEqual([0, 12, 36]);
    expect(at(72)).toEqual([0, 12, 36, 72]);
  });

  it("unlocks piece sets at 0, 24, 48 and 96 stars", () => {
    const at = (stars: number) => unlockedThemes(stars).pieces.map((set) => set.stars);
    expect(at(23)).toEqual([0]);
    expect(at(24)).toEqual([0, 24]);
    expect(at(47)).toEqual([0, 24]);
    expect(at(48)).toEqual([0, 24, 48]);
    expect(at(95)).toEqual([0, 24, 48]);
    expect(at(96)).toEqual([0, 24, 48, 96]);
    expect(BOARD_THEMES).toHaveLength(4);
    expect(PIECE_SETS).toHaveLength(4);
  });
});

describe("nextUnlock", () => {
  it("names the next chapter or cosmetic with the missing stars", () => {
    expect(nextUnlock(0)).toMatchObject({ kind: "board", id: "felt-parchment", remaining: 12 });
    expect(nextUnlock(12)).toMatchObject({ kind: "chapter", id: "2", remaining: 12 });
    expect(nextUnlock(23)).toMatchObject({ kind: "chapter", id: "2", remaining: 1 });
    expect(nextUnlock(24)).toMatchObject({ kind: "board", id: "slate-brass", remaining: 12 });
    expect(nextUnlock(104)).toMatchObject({ kind: "chapter", id: "4", remaining: 1 });
    expect(nextUnlock(96)).toMatchObject({ kind: "chapter", id: "4", remaining: 9 });
  });

  it("is null once everything is unlocked", () => {
    expect(nextUnlock(104)).not.toBeNull();
    expect(nextUnlock(105)).toBeNull();
    expect(nextUnlock(180)).toBeNull();
  });

  it("orders the unlock list by stars and counts reached unlocks", () => {
    const stars = ALL_UNLOCKS.map((unlock) => unlock.stars);
    expect(stars).toEqual([...stars].sort((a, b) => a - b));
    expect(unlocksReached(0)).toEqual([]);
    expect(unlocksReached(180)).toHaveLength(ALL_UNLOCKS.length);
    expect(ALL_UNLOCKS).toHaveLength(9);
  });
});
