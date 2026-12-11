import { describe, expect, it } from "vitest";
import { drawIn, mateIn, promoteIn, stalemateIn, winMaterialIn } from "../src/content/types";
import { dailyPuzzle } from "../src/daily";
import { dailyShareText, formatDuration, objectiveGoal, pgnShareText } from "../src/progress/share";

const DATE = { year: 2026, month: 12, day: 10 };
const base = { date: DATE, seconds: 42, objective: mateIn(2), streak: 7 };

describe("dailyShareText", () => {
  it("matches the format in product.md for three stars", () => {
    expect(dailyShareText({ ...base, stars: 3 })).toBe(
      "Chess Daily 2026-12-10\n3 stars  0:42\nMate in two\nStreak 7",
    );
  });

  it("covers one, two and three stars", () => {
    expect(dailyShareText({ ...base, stars: 1 }).split("\n")[1]).toBe("1 star  0:42");
    expect(dailyShareText({ ...base, stars: 2 }).split("\n")[1]).toBe("2 stars  0:42");
    expect(dailyShareText({ ...base, stars: 3 }).split("\n")[1]).toBe("3 stars  0:42");
  });

  it("omits the streak line without a streak", () => {
    expect(dailyShareText({ ...base, stars: 2, streak: null })).not.toContain("Streak");
    expect(dailyShareText({ ...base, stars: 2, streak: 0 })).not.toContain("Streak");
  });

  it("holds no URL and no solution for sixty different dates", () => {
    for (let offset = 0; offset < 60; offset++) {
      const date = { year: 2026, month: 1 + Math.floor(offset / 28), day: 1 + (offset % 28) };
      const variant = dailyPuzzle(date);
      const text = dailyShareText({
        date,
        stars: 3,
        seconds: 75,
        objective: variant.objective,
        streak: 12,
      });
      expect(text).not.toMatch(/https?:|www\.|\.com|\/\//);
      expect(text).not.toMatch(/\b[a-h][1-8]\b/);
      for (const move of variant.puzzle.solution) expect(text).not.toContain(move);
      expect(text.split("\n")).toHaveLength(4);
    }
  });
});

describe("formatDuration", () => {
  it.each([
    [0, "0:00"],
    [42, "0:42"],
    [60, "1:00"],
    [75.4, "1:15"],
    [754, "12:34"],
    [-5, "0:00"],
    [Number.NaN, "0:00"],
  ])("formats %f as %s", (seconds, text) => {
    expect(formatDuration(seconds)).toBe(text);
  });
});

describe("objectiveGoal", () => {
  it("names every objective type without a move", () => {
    expect(objectiveGoal(mateIn(1))).toBe("Mate in one");
    expect(objectiveGoal(winMaterialIn(2, 300))).toBe("Win material in two");
    expect(objectiveGoal(promoteIn(3))).toBe("Promote in three");
    expect(objectiveGoal(stalemateIn(2))).toBe("Stalemate in two");
    expect(objectiveGoal(drawIn(4))).toBe("Draw in four");
    expect(objectiveGoal(mateIn(9))).toBe("Mate in 9");
  });
});

describe("pgnShareText", () => {
  it("shares the PGN text as it is", () => {
    expect(pgnShareText('[Event "x"]\n\n1. e4 e5 *\n')).toBe('[Event "x"]\n\n1. e4 e5 *');
  });
});
