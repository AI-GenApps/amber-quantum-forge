import {
  ARCHIVE_DAYS,
  addDays,
  createGame,
  dailyPuzzle,
  dailyShareText,
  displayStreak,
  formatDate,
  type LocalDate,
  MEDALLIONS,
  type StreakEvent,
  weekdayChapter,
  weekdayIndex,
} from "@web-games/chess-core";
import { createMemoryAdapter } from "@web-games/kit";
import { beforeAll, describe, expect, it } from "vitest";
import { createServices, type Services } from "../../src/services";
import { solvePuzzle } from "./solve";

const START: LocalDate = { year: 2026, month: 12, day: 7 };
const DAYS = 40;
const MISSED = new Set([5, 8, 9]);
const HINT_DAYS = new Set([1, 11, 20]);

interface DayLog {
  day: number;
  date: string;
  played: boolean;
  stars: number | null;
  event: StreakEvent | null;
  freezesAfter: number;
  shownBefore: number;
  shownAfter: number;
}

let clock = new Date(2026, 11, 7, 9, 0, 0);
let services: Services;
const log: DayLog[] = [];

const dateOf = (day: number): LocalDate => addDays(START, day);

const setDay = (day: number): LocalDate => {
  const date = dateOf(day);
  clock = new Date(date.year, date.month - 1, date.day, 9, 0, 0);
  return date;
};

const freezes = (): number => services.state.save.get().daily.streak.freezes;

beforeAll(async () => {
  services = createServices({ adapter: createMemoryAdapter(), clock: () => clock, delayMs: 0 });
  setDay(0);
  await services.start();
  for (let day = 0; day < DAYS; day += 1) {
    const date = setDay(day);
    services.state.refreshOnOpen();
    const shownBefore = services.state.daily().streak;
    if (MISSED.has(day)) {
      log.push({
        day,
        date: formatDate(date),
        played: false,
        stars: null,
        event: null,
        freezesAfter: freezes(),
        shownBefore,
        shownAfter: shownBefore,
      });
      continue;
    }
    const variant = dailyPuzzle(date);
    const attempt = await solvePuzzle(variant.puzzle, { hints: HINT_DAYS.has(day) ? 1 : 0 });
    const { outcome } = services.state.finishDaily(date, {
      hints: attempt.hints,
      shownSolution: attempt.shownSolution,
      seconds: attempt.seconds,
    });
    log.push({
      day,
      date: formatDate(date),
      played: true,
      stars: outcome.progress.results[formatDate(date)]?.stars ?? null,
      event: outcome.event,
      freezesAfter: freezes(),
      shownBefore,
      shownAfter: services.state.daily().streak,
    });
  }
}, 120000);

const at = (day: number): DayLog => {
  const entry = log[day];
  if (entry === undefined) throw new Error(`no log for day ${day}`);
  return entry;
};

describe("40-day daily simulation (fake clock, real services and puzzle sessions)", () => {
  it("covers 40 consecutive dates starting on a Monday", () => {
    expect(log).toHaveLength(DAYS);
    expect(weekdayIndex(START)).toBe(0);
    expect(at(0).date).toBe("2026-12-07");
    expect(at(39).date).toBe("2027-01-15");
  });

  it("serves the weekday chapter every day", () => {
    for (let day = 0; day < DAYS; day += 1) {
      const date = dateOf(day);
      expect(dailyPuzzle(date).chapter, formatDate(date)).toBe(weekdayChapter(date));
    }
    expect([0, 1, 2, 3, 4, 5, 6].map((day) => dailyPuzzle(dateOf(day)).chapter)).toEqual([
      1, 2, 3, 2, 3, 4, 4,
    ]);
  });

  it("matches an independent streak model day by day", () => {
    let streak = 0;
    let lastPlayed = -99;
    let held = 0;
    for (const entry of log) {
      if (entry.day % 7 === 0) held = Math.min(1, held + 1);
      if (entry.played) {
        const gap = entry.day - lastPlayed;
        if (gap === 1) streak += 1;
        else if (gap === 2 && held > 0) {
          streak += 1;
          held -= 1;
        } else streak = 1;
        lastPlayed = entry.day;
      }
      expect(entry.shownAfter, `streak on ${entry.date}`).toBe(streak);
      expect(entry.freezesAfter, `freezes on ${entry.date}`).toBe(held);
    }
    expect(services.state.save.get().daily.streak.current).toBe(streak);
    expect(streak).toBe(30);
  });

  it("spends the weekly freeze on exactly one missed day, then refills it next week", () => {
    expect(at(5).played).toBe(false);
    expect(at(5).freezesAfter).toBe(1);
    expect(at(6).event).toMatchObject({ kind: "extended", freezeUsed: true, medallion: null });
    expect(at(6).shownAfter).toBe(6);
    expect(at(6).freezesAfter).toBe(0);
    expect(at(7).freezesAfter).toBe(1);
    expect(at(7).shownAfter).toBe(7);
    expect(at(7).event).toMatchObject({ kind: "extended", freezeUsed: false, medallion: 7 });
    const spent = log.filter((entry) => entry.event?.freezeUsed);
    expect(spent.map((entry) => entry.date)).toEqual(["2026-12-13"]);
  });

  it("keeps showing the streak for one missed day with a freeze and drops it after two", () => {
    expect(at(6).shownBefore).toBe(5);
    expect(at(9).shownBefore).toBe(7);
    expect(at(10).shownBefore).toBe(0);
    expect(at(10).event).toMatchObject({ kind: "reset", freezeUsed: false });
    expect(at(10).shownAfter).toBe(1);
  });

  it("awards medallions 3, 7, 14 and 30 once each", () => {
    const awards = log
      .filter((entry) => entry.event?.medallion != null)
      .map((entry) => [entry.date, entry.event?.medallion]);
    expect(awards).toEqual([
      ["2026-12-09", 3],
      ["2026-12-14", 7],
      ["2026-12-30", 14],
      ["2027-01-15", 30],
    ]);
    expect(services.state.save.get().daily.streak.medallions).toEqual([3, 7, 14, 30]);
    expect(MEDALLIONS.slice(0, 4).map((medallion) => medallion.days)).toEqual([3, 7, 14, 30]);
    const view = services.state.daily();
    expect(view.medallions.filter((medallion) => medallion.earned).map((m) => m.days)).toEqual([
      3, 7, 14, 30,
    ]);
    expect(view.nextMedallion).toBe(60);
  });

  it("gives 3 stars hint free and 2 stars with one hint", () => {
    for (const entry of log.filter((item) => item.played)) {
      expect(entry.stars, entry.date).toBe(HINT_DAYS.has(entry.day) ? 2 : 3);
    }
  });

  it("ends with the 30 day streak saved", () => {
    const save = services.state.save.get();
    expect(save.daily.streak).toMatchObject({ current: 30, lastDay: "2027-01-15" });
    expect(Object.keys(save.daily.results)).toHaveLength(DAYS - MISSED.size);
    expect(displayStreak(save.daily.streak, dateOf(39))).toBe(30);
    expect(services.state.statistics()).toMatchObject({
      dailiesSolved: 37,
      archiveSolved: 0,
      currentStreak: 30,
      longestStreak: 30,
    });
  });

  it("builds a share text without the solution", () => {
    const date = dateOf(39);
    const variant = dailyPuzzle(date);
    const result = services.state.save.get().daily.results[formatDate(date)];
    const text = dailyShareText({
      date,
      stars: result?.stars ?? 0,
      seconds: result?.seconds ?? 0,
      objective: variant.objective,
      streak: services.state.daily().streak,
    });
    const lines = text.split("\n");
    expect(lines[0]).toBe("Chess Daily 2027-01-15");
    expect(lines[1]).toMatch(/^3 stars {2}0:20$/);
    expect(lines[2]).toMatch(/^(Mate|Win material|Promote|Stalemate|Draw) in /);
    expect(lines[3]).toBe("Streak 30");
    for (const move of variant.puzzle.solution) expect(text).not.toContain(move);
    expect(text).not.toMatch(/[a-h][1-8][a-h][1-8]/);
  });
});

describe("archive after the simulation", () => {
  const today = dateOf(39);

  it("lists the 30 previous dates with the missed days still open", () => {
    const list = services.state.archive();
    expect(list).toHaveLength(ARCHIVE_DAYS);
    expect(list[0]?.key).toBe("2027-01-14");
    expect(list[29]?.key).toBe("2026-12-16");
    expect(list.filter((entry) => entry.result === null).map((entry) => entry.key)).toEqual([
      "2026-12-16",
    ]);
  });

  it("solves an archive day without touching the streak, and refuses a date outside the window", async () => {
    const open = dateOf(9);
    const before = services.state.save.get().daily.streak;
    const attempt = await solvePuzzle(dailyPuzzle(open).puzzle);
    const { outcome } = services.state.finishDaily(open, attempt);
    expect(outcome.kind).toBe("archive");
    expect(outcome.event?.kind).toBe("archive");
    expect(services.state.save.get().daily.streak).toEqual(before);
    expect(services.state.statistics().archiveSolved).toBe(1);
    const tooOld = addDays(today, -(ARCHIVE_DAYS + 1));
    const refused = services.state.finishDaily(tooOld, attempt);
    expect(refused.outcome.kind).toBeNull();
    expect(services.state.save.get().daily.results[formatDate(tooOld)]).toBeUndefined();
  });

  it("keeps the streak when the clock moves back", async () => {
    clock = new Date(2027, 0, 10, 9, 0, 0);
    services.state.refreshOnOpen();
    expect(services.state.daily().streak).toBe(30);
    const variant = dailyPuzzle(dateOf(34));
    const attempt = await solvePuzzle(variant.puzzle);
    services.state.finishDaily(dateOf(34), attempt);
    expect(services.state.save.get().daily.streak.current).toBe(30);
    expect(services.state.save.get().daily.streak.medallions).toEqual([3, 7, 14, 30]);
  });

  it("clears everything on an app reset", async () => {
    await services.reset();
    expect(services.state.save.get().daily.streak.current).toBe(0);
    expect(services.state.save.get().daily.results).toEqual({});
  });
});

describe("365 day validity", () => {
  it("serves a loadable puzzle of the weekday chapter on 365 consecutive dates", () => {
    const seen = new Set<string>();
    for (let day = 0; day < 365; day += 1) {
      const date = dateOf(day);
      const variant = dailyPuzzle(date);
      expect(variant.chapter, formatDate(date)).toBe(weekdayChapter(date));
      expect(createGame(variant.puzzle.fen).legalMoves().length, formatDate(date)).toBeGreaterThan(
        0,
      );
      expect(variant.puzzle.solution.length, formatDate(date)).toBeGreaterThan(0);
      seen.add(`${variant.puzzleId}:${variant.symmetry}`);
    }
    expect(seen.size).toBeGreaterThan(100);
  });
});
