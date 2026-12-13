import { emptySave } from "@web-games/tide-tiles-core";
import { describe, expect, it } from "vitest";
import { dailyStatus, recentDays, streakOf, utcDateKey } from "../src/daily/daily";
import { defaultMeta } from "../src/save/meta";

const days = (...dates: string[]): Record<string, number> =>
  Object.fromEntries(dates.map((d, i) => [d, 100 + i]));

describe("daily helpers", () => {
  it("uses the UTC date, not the local one", () => {
    expect(utcDateKey(new Date("2026-12-13T23:30:00-05:00"))).toBe("2026-12-14");
    expect(utcDateKey(new Date("2026-12-13T00:10:00Z"))).toBe("2026-12-13");
  });

  it("reports fresh, in progress and done", () => {
    const save = emptySave();
    const meta = defaultMeta();
    expect(dailyStatus(save, meta, "2026-12-13")).toEqual({ kind: "fresh" });
    const run = { date: "2026-12-13", moves: "AB", finished: false };
    expect(dailyStatus(save, { ...meta, dailyRun: run }, "2026-12-13")).toEqual({
      kind: "inProgress",
      run,
    });
    expect(
      dailyStatus(save, { ...meta, dailyRun: { ...run, date: "2026-12-12" } }, "2026-12-13"),
    ).toEqual({
      kind: "fresh",
    });
    expect(dailyStatus({ ...save, daily: { "2026-12-13": 480 } }, meta, "2026-12-13")).toEqual({
      kind: "done",
      score: 480,
    });
  });

  it("counts streaks, which stay alive until today is missed", () => {
    expect(streakOf({}, "2026-12-13")).toEqual({ current: 0, best: 0 });
    expect(streakOf(days("2026-12-11", "2026-12-12", "2026-12-13"), "2026-12-13")).toEqual({
      current: 3,
      best: 3,
    });
    // Yesterday banked, today still open: the streak is alive.
    expect(streakOf(days("2026-12-11", "2026-12-12"), "2026-12-13").current).toBe(2);
    // A missed day breaks it, but the best stays.
    expect(streakOf(days("2026-12-09", "2026-12-10", "2026-12-11"), "2026-12-13")).toEqual({
      current: 0,
      best: 3,
    });
    expect(streakOf(days("2026-11-30", "2026-12-01", "2026-12-13"), "2026-12-13")).toEqual({
      current: 1,
      best: 2,
    });
  });

  it("lists the recent days newest first", () => {
    const list = recentDays({ "2026-12-12": 90 }, "2026-12-13", 3);
    expect(list).toEqual([
      { date: "2026-12-13", score: null },
      { date: "2026-12-12", score: 90 },
      { date: "2026-12-11", score: null },
    ]);
  });
});
