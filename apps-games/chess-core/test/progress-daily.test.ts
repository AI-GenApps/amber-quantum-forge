import { describe, expect, it } from "vitest";
import { addDays, formatDate, type LocalDate } from "../src/daily";
import {
  archiveSolved,
  classifyDate,
  type DailyProgress,
  dailiesSolved,
  solveDaily,
} from "../src/progress/daily";
import { emptyStreak } from "../src/progress/streak";

const TODAY: LocalDate = { year: 2026, month: 12, day: 10 };
const empty = (): DailyProgress => ({ streak: emptyStreak(), results: {} });
const solve = (hints: number, seconds: number, shownSolution = false) => ({
  hints,
  shownSolution,
  seconds,
});

describe("classifyDate", () => {
  it("separates today, the 30-day archive and everything else", () => {
    expect(classifyDate(TODAY, TODAY)).toBe("daily");
    expect(classifyDate(TODAY, addDays(TODAY, -1))).toBe("archive");
    expect(classifyDate(TODAY, addDays(TODAY, -30))).toBe("archive");
    expect(classifyDate(TODAY, addDays(TODAY, -31))).toBeNull();
    expect(classifyDate(TODAY, addDays(TODAY, 1))).toBeNull();
  });
});

describe("solveDaily", () => {
  it("records today's solve and starts the streak", () => {
    const outcome = solveDaily(empty(), TODAY, TODAY, solve(0, 42));
    expect(outcome.kind).toBe("daily");
    expect(outcome.event?.kind).toBe("started");
    expect(outcome.improved).toBe(true);
    expect(outcome.progress.streak.current).toBe(1);
    expect(outcome.progress.results[formatDate(TODAY)]).toEqual({
      stars: 3,
      seconds: 42,
      kind: "daily",
    });
    expect(dailiesSolved(outcome.progress.results)).toBe(1);
  });

  it("records archive solves without touching the streak", () => {
    const start = solveDaily(empty(), TODAY, TODAY, solve(0, 30)).progress;
    const date = addDays(TODAY, -4);
    const outcome = solveDaily(start, TODAY, date, solve(1, 90));
    expect(outcome.kind).toBe("archive");
    expect(outcome.event?.kind).toBe("archive");
    expect(outcome.progress.streak).toBe(start.streak);
    expect(outcome.progress.results[formatDate(date)]?.stars).toBe(2);
    expect(archiveSolved(outcome.progress.results)).toBe(1);
    expect(dailiesSolved(outcome.progress.results)).toBe(1);
  });

  it("rejects dates outside the archive window", () => {
    const outcome = solveDaily(empty(), TODAY, addDays(TODAY, -45), solve(0, 10));
    expect(outcome.kind).toBeNull();
    expect(outcome.progress).toEqual(empty());
  });

  it("keeps the best stars and time on a replay and the original kind", () => {
    let progress = solveDaily(empty(), TODAY, TODAY, solve(2, 80)).progress;
    let outcome = solveDaily(progress, TODAY, TODAY, solve(0, 120));
    progress = outcome.progress;
    expect(outcome.improved).toBe(true);
    expect(progress.results[formatDate(TODAY)]).toEqual({ stars: 3, seconds: 80, kind: "daily" });
    expect(outcome.event?.kind).toBe("same-day");
    outcome = solveDaily(progress, TODAY, TODAY, solve(2, 200));
    expect(outcome.improved).toBe(false);
    expect(outcome.progress.results[formatDate(TODAY)]?.stars).toBe(3);
  });

  it("does not take a time from a shown solution", () => {
    const outcome = solveDaily(empty(), TODAY, TODAY, solve(0, 5, true));
    expect(outcome.progress.results[formatDate(TODAY)]).toMatchObject({ stars: 1 });
  });

  it("extends the streak across consecutive days", () => {
    let progress = empty();
    for (let back = 3; back >= 0; back--) {
      progress = solveDaily(
        progress,
        addDays(TODAY, -back),
        addDays(TODAY, -back),
        solve(0, 20),
      ).progress;
    }
    expect(progress.streak.current).toBe(4);
    expect(progress.streak.medallions).toEqual([3]);
  });
});
