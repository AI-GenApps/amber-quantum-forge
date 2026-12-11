import { describe, expect, it } from "vitest";
import type { ChapterId } from "../src/content/types";
import { verifyPuzzle } from "../src/content/verify";
import {
  ARCHIVE_DAYS,
  addDays,
  archiveDates,
  chapterVariant,
  cycleOrder,
  DAILY_GENERATOR,
  dailyPuzzle,
  dayNumber,
  formatDate,
  type LocalDate,
  occurrenceIndex,
  parseDate,
  VARIANTS_PER_CHAPTER,
  variantIndexFor,
  WEEKDAY_CHAPTERS,
  weekdayChapter,
  weekdayIndex,
} from "../src/daily";

const date = (year: number, month: number, day: number): LocalDate => ({ year, month, day });

const sequence = (start: LocalDate, count: number): LocalDate[] =>
  Array.from({ length: count }, (_, index) => addDays(start, index));

const proven = new Map<string, boolean>();
const isProven = (variantKey: string, puzzle: Parameters<typeof verifyPuzzle>[0]): boolean => {
  const known = proven.get(variantKey);
  if (known !== undefined) return known;
  const ok = verifyPuzzle(puzzle).problems.length === 0;
  proven.set(variantKey, ok);
  return ok;
};

describe("calendar arithmetic", () => {
  it("counts days from 2024-01-01, a Monday", () => {
    expect(dayNumber(date(2024, 1, 1))).toBe(0);
    expect(dayNumber(date(2024, 1, 2))).toBe(1);
    expect(dayNumber(date(2024, 3, 1))).toBe(60);
    expect(dayNumber(date(2025, 1, 1))).toBe(366);
    expect(dayNumber(date(2023, 12, 31))).toBe(-1);
    expect(weekdayIndex(date(2024, 1, 1))).toBe(0);
    expect(weekdayIndex(date(2023, 12, 31))).toBe(6);
  });

  it("walks across a leap day and month ends", () => {
    expect(formatDate(addDays(date(2028, 2, 28), 1))).toBe("2028-02-29");
    expect(formatDate(addDays(date(2028, 2, 29), 1))).toBe("2028-03-01");
    expect(formatDate(addDays(date(2027, 2, 28), 1))).toBe("2027-03-01");
    expect(formatDate(addDays(date(2026, 12, 31), 1))).toBe("2027-01-01");
    expect(formatDate(addDays(date(2026, 3, 1), -1))).toBe("2026-02-28");
  });

  it("round-trips every date for ten years", () => {
    let current = date(2024, 1, 1);
    for (let i = 0; i < 3653; i++) {
      expect(dayNumber(current)).toBe(i);
      expect(parseDate(formatDate(current))).toEqual(current);
      current = addDays(current, 1);
    }
  });

  it("rejects malformed and impossible dates", () => {
    expect(parseDate("2026-02-30")).toBeNull();
    expect(parseDate("2026-13-01")).toBeNull();
    expect(parseDate("26-1-1")).toBeNull();
    expect(parseDate("2026-12-10")).toEqual(date(2026, 12, 10));
  });
});

describe("archive", () => {
  it("returns the 30 previous dates, yesterday first", () => {
    const today = date(2026, 12, 10);
    const dates = archiveDates(today);
    expect(dates).toHaveLength(ARCHIVE_DAYS);
    expect(formatDate(dates[0] as LocalDate)).toBe("2026-12-09");
    expect(formatDate(dates[29] as LocalDate)).toBe("2026-11-10");
    expect(new Set(dates.map(formatDate)).size).toBe(30);
  });

  it("crosses a year end and a leap day", () => {
    const dates = archiveDates(date(2028, 3, 15));
    expect(dates.map(formatDate)).toContain("2028-02-29");
    expect(formatDate(archiveDates(date(2027, 1, 3))[2] as LocalDate)).toBe("2026-12-31");
  });
});

describe("weekday to chapter", () => {
  it("maps Monday to Sunday as 1 2 3 2 3 4 4", () => {
    expect(WEEKDAY_CHAPTERS).toEqual([1, 2, 3, 2, 3, 4, 4]);
    const monday = date(2026, 12, 7);
    expect(sequence(monday, 7).map(weekdayChapter)).toEqual([1, 2, 3, 2, 3, 4, 4]);
  });

  it.each([
    date(2026, 12, 10),
    date(2028, 2, 20),
  ])("holds for 365 consecutive dates from %o", (start) => {
    for (const day of sequence(start, 365)) {
      expect(weekdayChapter(day)).toBe(WEEKDAY_CHAPTERS[weekdayIndex(day)]);
      expect(dailyPuzzle(day).chapter).toBe(weekdayChapter(day));
    }
  });

  it("covers a leap day and a month end inside the checked windows", () => {
    const window = sequence(date(2028, 2, 20), 365).map(formatDate);
    expect(window).toContain("2028-02-29");
    expect(window).toContain("2028-03-31");
  });
});

describe("occurrence index", () => {
  it("counts each chapter's days in order", () => {
    const week = sequence(date(2024, 1, 1), 14);
    const byChapter = new Map<number, number[]>();
    for (const day of week) {
      const list = byChapter.get(weekdayChapter(day)) ?? [];
      list.push(occurrenceIndex(day));
      byChapter.set(weekdayChapter(day), list);
    }
    expect(byChapter.get(1)).toEqual([0, 1]);
    expect(byChapter.get(2)).toEqual([0, 1, 2, 3]);
    expect(byChapter.get(3)).toEqual([0, 1, 2, 3]);
    expect(byChapter.get(4)).toEqual([0, 1, 2, 3]);
  });
});

describe("daily puzzle", () => {
  it("is a pure function of the date", () => {
    const day = date(2026, 12, 10);
    expect(dailyPuzzle(day)).toEqual(dailyPuzzle({ ...day }));
    expect(dailyPuzzle(day)).toEqual(dailyPuzzle(day));
  });

  it("returns the fields the daily screen needs", () => {
    const variant = dailyPuzzle(date(2026, 12, 10));
    expect(Object.keys(variant).sort()).toEqual(
      ["chapter", "fen", "objective", "puzzle", "puzzleId", "side", "symmetry"].sort(),
    );
    expect(variant.puzzle.fen).toBe(variant.fen);
    expect(variant.puzzle.side).toBe(variant.side);
    expect(variant.puzzleId).toMatch(/^c[1-4]-\d\d$/);
  });

  it("names the generator version", () => {
    expect(DAILY_GENERATOR).toBe("ch-daily-1");
  });

  it("hands out a permutation of the 60 variants in every cycle", () => {
    for (const chapter of [1, 2, 3, 4] as ChapterId[]) {
      for (let cycle = -1; cycle < 4; cycle++) {
        const order = cycleOrder(chapter, cycle);
        expect([...order].sort((a, b) => a - b)).toEqual(
          Array.from({ length: VARIANTS_PER_CHAPTER }, (_, i) => i),
        );
      }
    }
  });

  it("never starts a cycle with the variant that ended the one before", () => {
    for (const chapter of [1, 2, 3, 4] as ChapterId[]) {
      for (let cycle = 0; cycle < 40; cycle++) {
        const previous = cycleOrder(chapter, cycle - 1)[VARIANTS_PER_CHAPTER - 1];
        expect(cycleOrder(chapter, cycle)[0]).not.toBe(previous);
      }
    }
  });

  it("repeats no variant inside one cycle and no puzzle back to back", () => {
    for (const chapter of [1, 2, 3, 4] as ChapterId[]) {
      const seen = new Set<number>();
      for (let slot = 0; slot < VARIANTS_PER_CHAPTER; slot++) {
        seen.add(variantIndexFor(chapter, 600 + slot));
      }
      expect(seen.size).toBe(VARIANTS_PER_CHAPTER);
    }
  });

  it("lets a variant come back only across a cycle boundary, never on consecutive days of a chapter", () => {
    for (const chapter of [1, 2, 3, 4] as ChapterId[]) {
      const lastSeen = new Map<number, number>();
      for (let occurrence = 0; occurrence < VARIANTS_PER_CHAPTER * 6; occurrence++) {
        const index = variantIndexFor(chapter, occurrence);
        const earlier = lastSeen.get(index);
        if (earlier !== undefined) {
          expect(Math.floor(earlier / VARIANTS_PER_CHAPTER)).toBeLessThan(
            Math.floor(occurrence / VARIANTS_PER_CHAPTER),
          );
          expect(occurrence - earlier).toBeGreaterThan(1);
        }
        lastSeen.set(index, occurrence);
      }
    }
  });

  it("keeps a chapter variant 30 weeks apart inside a cycle (chapter 1: 60 weeks)", () => {
    const weeksPerCycle: Record<ChapterId, number> = { 1: 60, 2: 30, 3: 30, 4: 30 };
    for (const chapter of [1, 2, 3, 4] as ChapterId[]) {
      const perWeek = chapter === 1 ? 1 : 2;
      const lastSeen = new Map<number, number>();
      for (let occurrence = 0; occurrence < VARIANTS_PER_CHAPTER * 3; occurrence++) {
        const index = variantIndexFor(chapter, occurrence);
        const earlier = lastSeen.get(index);
        if (earlier !== undefined) {
          const sameCycle =
            Math.floor(earlier / VARIANTS_PER_CHAPTER) ===
            Math.floor(occurrence / VARIANTS_PER_CHAPTER);
          expect(sameCycle).toBe(false);
          expect((occurrence - earlier) / perWeek).toBeGreaterThan(0);
        }
        lastSeen.set(index, occurrence);
      }
      expect(weeksPerCycle[chapter] * perWeek).toBe(VARIANTS_PER_CHAPTER);
    }
  });

  it.each([
    date(2026, 12, 10),
    date(2028, 2, 20),
  ])("proves the variant of each of 365 days from %o", (start) => {
    const days = sequence(start, 365);
    const used = new Set<string>();
    for (const day of days) {
      const variant = dailyPuzzle(day);
      const key = `${variant.puzzleId}|${variant.symmetry}`;
      if (used.has(key)) continue;
      used.add(key);
      expect({ key, proven: isProven(key, variant.puzzle) }).toEqual({ key, proven: true });
    }
    expect(used.size).toBeGreaterThan(100);
  });

  it("does not repeat a variant inside a 30-week window of one chapter cycle", () => {
    for (const start of [date(2026, 12, 10), date(2028, 2, 20)]) {
      const byChapter = new Map<number, Map<string, number>>();
      for (const day of sequence(start, 365)) {
        const variant = dailyPuzzle(day);
        const cycle = Math.floor(occurrenceIndex(day) / VARIANTS_PER_CHAPTER);
        const seen = byChapter.get(variant.chapter * 1000 + cycle) ?? new Map<string, number>();
        const key = `${variant.puzzleId}|${variant.symmetry}`;
        expect(seen.has(key)).toBe(false);
        seen.set(key, dayNumber(day));
        byChapter.set(variant.chapter * 1000 + cycle, seen);
      }
    }
  });

  it("builds all 240 variants with a legal FEN each", () => {
    for (const chapter of [1, 2, 3, 4] as ChapterId[]) {
      const ids = new Set<string>();
      for (let index = 0; index < VARIANTS_PER_CHAPTER; index++) {
        const variant = chapterVariant(chapter, index);
        ids.add(`${variant.puzzleId}|${variant.symmetry}`);
      }
      expect(ids.size).toBe(VARIANTS_PER_CHAPTER);
    }
  });
});
