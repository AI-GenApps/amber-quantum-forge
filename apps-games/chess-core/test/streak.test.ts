import { describe, expect, it } from "vitest";
import { addDays, dayNumber, formatDate, type LocalDate, weekdayIndex } from "../src/daily";
import { MEDALLIONS } from "../src/economy";
import {
  displayStreak,
  emptyStreak,
  freezeAvailable,
  medallionsFor,
  nextMedallion,
  recordArchive,
  recordDaily,
  refreshFreeze,
  type StreakState,
  weekStart,
} from "../src/progress/streak";
import { mulberry32, nextInt } from "../src/rng";

const MONDAY: LocalDate = { year: 2026, month: 1, day: 5 };
const day = (offset: number): LocalDate => addDays(MONDAY, offset);

const play = (state: StreakState, offsets: readonly number[]): StreakState =>
  offsets.reduce((current, offset) => recordDaily(current, day(offset)).state, state);

describe("weeks", () => {
  it("anchors weeks on Monday", () => {
    expect(weekdayIndex(MONDAY)).toBe(0);
    expect(weekStart(day(0))).toBe(weekStart(day(6)));
    expect(weekStart(day(7))).toBe(weekStart(day(0)) + 7);
  });
});

describe("consecutive days", () => {
  it("starts at 1 and extends by one each day", () => {
    const first = recordDaily(emptyStreak(), day(0));
    expect(first.event.kind).toBe("started");
    expect(first.state.current).toBe(1);
    const second = recordDaily(first.state, day(1));
    expect(second.event.kind).toBe("extended");
    expect(second.state.current).toBe(2);
    expect(second.state.lastDay).toBe(formatDate(day(1)));
  });

  it("does nothing for a second solve on the same day", () => {
    const once = recordDaily(emptyStreak(), day(0)).state;
    const twice = recordDaily(once, day(0));
    expect(twice.event.kind).toBe("same-day");
    expect(twice.state).toEqual(once);
  });
});

describe("missed days and the freeze", () => {
  it("spends the weekly freeze on exactly one missed day", () => {
    const before = play(emptyStreak(), [0, 1]);
    expect(before.freezes).toBe(1);
    const result = recordDaily(before, day(3));
    expect(result.event).toMatchObject({ kind: "extended", freezeUsed: true });
    expect(result.state.current).toBe(3);
    expect(result.state.freezes).toBe(0);
  });

  it("resets after one missed day when no freeze is left", () => {
    const spent = recordDaily(play(emptyStreak(), [0, 1]), day(3)).state;
    const result = recordDaily(spent, day(5));
    expect(result.event.kind).toBe("reset");
    expect(result.state.current).toBe(1);
    expect(result.state.longest).toBe(3);
  });

  it("resets after two or more missed days even with a freeze", () => {
    const before = play(emptyStreak(), [0, 1, 2]);
    expect(before.freezes).toBe(1);
    const result = recordDaily(before, day(5));
    expect(result.event).toMatchObject({ kind: "reset", freezeUsed: false });
    expect(result.state.current).toBe(1);
    expect(result.state.freezes).toBe(1);
    expect(recordDaily(before, day(40)).state.current).toBe(1);
  });

  it("grants one freeze in a new ISO week and caps it at one", () => {
    const week1 = play(emptyStreak(), [0]);
    expect(week1.freezes).toBe(1);
    expect(week1.freezeWeek).toBe(weekStart(day(0)));
    expect(refreshFreeze(week1, day(6))).toBe(week1);
    const week2 = refreshFreeze(week1, day(7));
    expect(week2.freezes).toBe(1);
    expect(week2.freezeWeek).toBe(weekStart(day(7)));
    const spent = { ...week1, freezes: 0 };
    expect(refreshFreeze(spent, day(6)).freezes).toBe(0);
    expect(refreshFreeze(spent, day(7)).freezes).toBe(1);
    expect(refreshFreeze(spent, day(70)).freezes).toBe(1);
  });

  it("a freeze refilled on Monday covers a missed Sunday", () => {
    let state = play(emptyStreak(), [0, 2, 3, 4, 5]);
    expect(state.current).toBe(5);
    expect(state.freezes).toBe(0);
    const result = recordDaily(state, day(7));
    state = result.state;
    expect(result.event).toMatchObject({ kind: "extended", freezeUsed: true });
    expect(state.current).toBe(6);
    expect(state.freezes).toBe(0);
    expect(recordDaily(play(emptyStreak(), [0, 2, 3, 4, 5]), day(6)).state.current).toBe(6);
  });

  it("reports whether a freeze is available without changing the state", () => {
    const state = play(emptyStreak(), [0]);
    expect(freezeAvailable(state, day(1))).toBe(true);
    expect(freezeAvailable({ ...state, freezes: 0 }, day(1))).toBe(false);
    expect(freezeAvailable({ ...state, freezes: 0 }, day(7))).toBe(true);
  });
});

describe("displayStreak", () => {
  const state = play(emptyStreak(), [0, 1, 2]);

  it("shows the streak while it is still alive", () => {
    expect(displayStreak(state, day(2))).toBe(3);
    expect(displayStreak(state, day(3))).toBe(3);
    expect(displayStreak(state, day(4))).toBe(3);
  });

  it("drops to 0 once it can no longer be saved", () => {
    expect(displayStreak(state, day(5))).toBe(0);
    expect(displayStreak({ ...state, freezes: 0, freezeWeek: weekStart(day(2)) }, day(4))).toBe(0);
    expect(displayStreak(emptyStreak(), day(0))).toBe(0);
  });

  it("keeps the streak when the clock moves back", () => {
    expect(displayStreak(state, day(-3))).toBe(3);
  });
});

describe("archive solves", () => {
  it("never change the streak", () => {
    const state = play(emptyStreak(), [0, 1]);
    const result = recordArchive(state);
    expect(result.state).toBe(state);
    expect(result.event.kind).toBe("archive");
  });
});

describe("medallions", () => {
  it("awards each tier once at 3, 7, 14, 30, 60 and 100 days", () => {
    expect(MEDALLIONS.map((medallion) => medallion.days)).toEqual([3, 7, 14, 30, 60, 100]);
    let state = emptyStreak();
    const awarded: number[] = [];
    for (let offset = 0; offset < 100; offset++) {
      const result = recordDaily(state, day(offset));
      state = result.state;
      if (result.event.medallion !== null) awarded.push(result.event.medallion);
    }
    expect(awarded).toEqual([3, 7, 14, 30, 60, 100]);
    expect(state.medallions).toEqual([3, 7, 14, 30, 60, 100]);
    expect(nextMedallion(state)).toBeNull();
  });

  it("does not award again after a reset and a second run", () => {
    let state = play(emptyStreak(), [0, 1, 2, 3]);
    expect(state.medallions).toEqual([3]);
    state = recordDaily(state, day(20)).state;
    expect(state.current).toBe(1);
    const again = play(state, [21, 22]);
    expect(again.current).toBe(3);
    expect(again.medallions).toEqual([3]);
    expect(recordDaily(play(state, [21]), day(22)).event.medallion).toBeNull();
  });

  it("lists the tiers reached and the next one", () => {
    expect(medallionsFor(0)).toEqual([]);
    expect(medallionsFor(7)).toEqual([3, 7]);
    expect(nextMedallion(play(emptyStreak(), [0, 1, 2]))).toBe(7);
  });
});

describe("a backwards clock", () => {
  it("never lowers the streak and never re-awards a medallion", () => {
    const state = play(emptyStreak(), [0, 1, 2, 3, 4]);
    for (const back of [-1, 0, 2, -30]) {
      const result = recordDaily(state, day(back));
      expect(result.state.current).toBe(5);
      expect(result.state.longest).toBe(5);
      expect(result.state.lastDay).toBe(formatDate(day(4)));
      expect(result.event.medallion).toBeNull();
      expect(result.state.medallions).toEqual([3]);
    }
    expect(recordDaily(state, day(2)).event.kind).toBe("clock-back");
    expect(refreshFreeze(state, day(-14))).toBe(state);
  });
});

describe("unreadable stored dates", () => {
  it("starts again when lastDay is not a real date", () => {
    const broken = { ...emptyStreak(), current: 4, longest: 4, lastDay: "garbage" };
    expect(recordDaily(broken, day(0)).state.current).toBe(1);
    expect(displayStreak(broken, day(0))).toBe(0);
  });
});

describe("400-day simulation", () => {
  it("keeps every invariant with random misses", () => {
    const rng = mulberry32(99);
    let state = emptyStreak();
    let longest = 0;
    let prevSolved: number | null = null;
    let freezesSpent = 0;
    for (let offset = 0; offset < 400; offset++) {
      if (nextInt(rng, 100) < 25) continue;
      const before = state;
      const result = recordDaily(before, day(offset));
      state = result.state;
      const gap = prevSolved === null ? null : offset - prevSolved;
      const freezeThere = refreshFreeze(before, day(offset)).freezes > 0;
      if (gap === 1) expect(state.current).toBe(before.current + 1);
      else if (gap === 2 && freezeThere && before.current > 0) {
        expect(state.current).toBe(before.current + 1);
        expect(result.event.freezeUsed).toBe(true);
        freezesSpent++;
      } else expect(state.current).toBe(1);
      longest = Math.max(longest, state.current);
      expect(state.longest).toBe(longest);
      expect(state.freezes).toBeGreaterThanOrEqual(0);
      expect(state.freezes).toBeLessThanOrEqual(1);
      expect(state.current).toBeLessThanOrEqual(offset + 1);
      expect(state.medallions).toEqual(medallionsFor(state.longest));
      expect(dayNumber(day(offset)) - dayNumber(day(0))).toBe(offset);
      prevSolved = offset;
    }
    expect(freezesSpent).toBeLessThanOrEqual(58);
    expect(freezesSpent).toBeGreaterThan(0);
  });
});
