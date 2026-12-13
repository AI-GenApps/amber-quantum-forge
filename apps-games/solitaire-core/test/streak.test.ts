import { describe, expect, it } from "vitest";
import { addDays, dayNumber, formatDate, parseDate, weekdayIndex } from "../src/dates";
import { MEDALLIONS } from "../src/economy";
import {
  classifyDate,
  type DailyProgress,
  dailiesWon,
  resultKey,
  winDaily,
} from "../src/progress/daily";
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

const MON = { year: 2026, month: 12, day: 7 };
const day = (offset: number) => addDays(MON, offset);

describe("dates", () => {
  it("anchors the epoch on a Monday", () => {
    expect(weekdayIndex({ year: 2024, month: 1, day: 1 })).toBe(0);
    expect(weekdayIndex(MON)).toBe(0);
    expect(weekdayIndex(day(6))).toBe(6);
  });

  it("round-trips dates through day numbers and text", () => {
    for (let n = -400; n < 3000; n += 37) {
      const date = addDays({ year: 2024, month: 1, day: 1 }, n);
      expect(dayNumber(date)).toBe(n);
      expect(parseDate(formatDate(date))).toEqual(date);
    }
  });

  it("rejects impossible dates", () => {
    expect(parseDate("2026-02-30")).toBeNull();
    expect(parseDate("2026-2-3")).toBeNull();
    expect(parseDate("nope")).toBeNull();
    expect(parseDate("2028-02-29")).not.toBeNull();
  });
});

describe("streak", () => {
  it("starts at one and extends day after day", () => {
    let state: StreakState = emptyStreak();
    const first = recordDaily(state, day(0));
    expect(first.event.kind).toBe("started");
    state = first.state;
    const second = recordDaily(state, day(1));
    expect(second.event.kind).toBe("extended");
    expect(second.state.current).toBe(2);
    expect(second.state.longest).toBe(2);
  });

  it("ignores a second win on the same day", () => {
    const first = recordDaily(emptyStreak(), day(0)).state;
    const again = recordDaily(first, day(0));
    expect(again.event.kind).toBe("same-day");
    expect(again.state.current).toBe(1);
  });

  it("ignores a clock that went backwards", () => {
    const first = recordDaily(emptyStreak(), day(3)).state;
    expect(recordDaily(first, day(1)).event.kind).toBe("clock-back");
  });

  it("resets after two or more missed days", () => {
    let state = recordDaily(recordDaily(emptyStreak(), day(0)).state, day(1)).state;
    const reset = recordDaily(state, day(4));
    expect(reset.event.kind).toBe("reset");
    expect(reset.state.current).toBe(1);
    expect(reset.state.longest).toBe(2);
    state = reset.state;
    expect(state.lastDay).toBe(formatDate(day(4)));
  });

  it("spends the weekly freeze to bridge exactly one missed day", () => {
    const state = recordDaily(emptyStreak(), day(0)).state;
    const bridged = recordDaily(state, day(2));
    expect(bridged.event.kind).toBe("extended");
    expect(bridged.event.freezeUsed).toBe(true);
    expect(bridged.state.current).toBe(2);
    expect(bridged.state.freezes).toBe(0);
  });

  it("cannot bridge twice in the same ISO week", () => {
    let state = recordDaily(emptyStreak(), day(0)).state;
    state = recordDaily(state, day(2)).state;
    const second = recordDaily(state, day(4));
    expect(second.event.kind).toBe("reset");
  });

  it("grants a fresh freeze on the next Monday and caps it at one", () => {
    let state = recordDaily(emptyStreak(), day(0)).state;
    expect(state.freezes).toBe(1);
    state = refreshFreeze(state, day(3));
    expect(state.freezes).toBe(1);
    const spent = recordDaily(state, day(2)).state;
    expect(spent.freezes).toBe(0);
    expect(refreshFreeze(spent, day(7)).freezes).toBe(1);
    expect(refreshFreeze(refreshFreeze(spent, day(7)), day(14)).freezes).toBe(1);
  });

  it("knows the start of the ISO week", () => {
    expect(weekStart(day(5))).toBe(dayNumber(MON));
    expect(freezeAvailable(emptyStreak(), day(0))).toBe(true);
  });

  it("shows a streak as alive only while it can still be saved", () => {
    const state = recordDaily(recordDaily(emptyStreak(), day(0)).state, day(1)).state;
    expect(displayStreak(state, day(1))).toBe(2);
    expect(displayStreak(state, day(2))).toBe(2);
    expect(displayStreak(state, day(3))).toBe(2);
    const spent = recordDaily(state, day(3)).state;
    expect(displayStreak(spent, day(5))).toBe(0);
    expect(displayStreak(emptyStreak(), day(0))).toBe(0);
  });

  it("awards each medallion once, at 3, 7, 14, 30, 60 and 100 days", () => {
    expect(MEDALLIONS.map((medallion) => medallion.days)).toEqual([3, 7, 14, 30, 60, 100]);
    let state = emptyStreak();
    const awarded: number[] = [];
    for (let i = 0; i < 101; i++) {
      const update = recordDaily(state, addDays({ year: 2026, month: 1, day: 5 }, i));
      if (update.event.medallion !== null) awarded.push(update.event.medallion);
      state = update.state;
    }
    expect(awarded).toEqual([3, 7, 14, 30, 60, 100]);
    expect(medallionsFor(30)).toEqual([3, 7, 14, 30]);
    expect(nextMedallion(emptyStreak())).toBe(3);
    expect(nextMedallion(state)).toBeNull();
  });

  it("does not change the streak for archive wins", () => {
    const state = recordDaily(emptyStreak(), day(0)).state;
    const update = recordArchive(state);
    expect(update.state).toBe(state);
    expect(update.event.kind).toBe("archive");
  });
});

describe("daily progress", () => {
  const empty: DailyProgress = { streak: emptyStreak(), results: {} };

  it("classifies today, the archive window and the future or too old", () => {
    expect(classifyDate(day(10), day(10))).toBe("daily");
    expect(classifyDate(day(10), day(9))).toBe("archive");
    expect(classifyDate(day(40), day(10))).toBe("archive");
    expect(classifyDate(day(41), day(10))).toBeNull();
    expect(classifyDate(day(10), day(11))).toBeNull();
  });

  it("records a win, extends the streak and keys the result by date and variant", () => {
    const out = winDaily(empty, day(0), day(0), "klondike", { hints: 0, seconds: 120, moves: 90 });
    expect(out.kind).toBe("daily");
    expect(out.improved).toBe(true);
    expect(out.progress.streak.current).toBe(1);
    expect(out.progress.results[resultKey(day(0), "klondike")]).toEqual({
      stars: 3,
      seconds: 120,
      moves: 90,
      kind: "daily",
    });
    expect(dailiesWon(out.progress.results)).toBe(1);
  });

  it("keeps the best stars, time and moves on a replay and reports no improvement", () => {
    const first = winDaily(empty, day(0), day(0), "freecell", {
      hints: 1,
      seconds: 200,
      moves: 100,
    });
    const second = winDaily(first.progress, day(0), day(0), "freecell", {
      hints: 0,
      seconds: 300,
      moves: 80,
    });
    const result = second.progress.results[resultKey(day(0), "freecell")];
    expect(result).toEqual({ stars: 3, seconds: 200, moves: 80, kind: "daily" });
    const third = winDaily(second.progress, day(0), day(0), "freecell", {
      hints: 5,
      seconds: 500,
      moves: 500,
    });
    expect(third.improved).toBe(false);
  });

  it("counts a second variant on the same day without a second streak step", () => {
    const first = winDaily(empty, day(0), day(0), "klondike", { hints: 0, seconds: 1, moves: 1 });
    const second = winDaily(first.progress, day(0), day(0), "spider", {
      hints: 0,
      seconds: 1,
      moves: 1,
    });
    expect(second.event?.kind).toBe("same-day");
    expect(second.progress.streak.current).toBe(1);
    expect(dailiesWon(second.progress.results)).toBe(2);
  });

  it("gives archive wins a result but leaves the streak alone", () => {
    const out = winDaily(empty, day(10), day(8), "freecell", { hints: 0, seconds: 1, moves: 1 });
    expect(out.kind).toBe("archive");
    expect(out.progress.streak.current).toBe(0);
    expect(Object.keys(out.progress.results)).toHaveLength(1);
  });

  it("ignores a date outside the window", () => {
    const out = winDaily(empty, day(100), day(0), "freecell", { hints: 0, seconds: 1, moves: 1 });
    expect(out.kind).toBeNull();
    expect(out.progress).toBe(empty);
  });
});
