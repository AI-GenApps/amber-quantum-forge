import { describe, expect, it } from "vitest";
import { makeRng } from "./helpers.testkit";
import {
  CHANGE_TICKS,
  FIRST_ROW,
  freeLanes,
  gapAt,
  generateRows,
  MAX_SPEED,
  MIN_GAP,
  ROUND_CAP,
  START_GAP,
  START_SPEED,
  speedAt,
} from "./rows";

describe("91 road dodge: speed and gaps", () => {
  it("starts at 260 pt/s, rises 8% every 10 s and caps at 520", () => {
    expect(speedAt(0)).toBe(START_SPEED);
    expect(speedAt(599)).toBe(START_SPEED);
    expect(speedAt(600)).toBeCloseTo(280.8, 5);
    expect(speedAt(1200)).toBeCloseTo(303.264, 3);
    expect(speedAt(60_000)).toBe(MAX_SPEED);
  });

  it("shrinks the gap from 1.0 s toward 0.55 s and stays above change time plus margin", () => {
    expect(gapAt(FIRST_ROW)).toBe(START_GAP - 1);
    expect(gapAt(100_000)).toBe(MIN_GAP);
    expect(MIN_GAP).toBeGreaterThanOrEqual(CHANGE_TICKS + 18);
    for (let at = 0; at <= ROUND_CAP; at += 30) expect(gapAt(at)).toBeGreaterThanOrEqual(MIN_GAP);
  });
});

describe("91 road dodge: row generation", () => {
  const rows = generateRows(makeRng(7));

  it("starts at 2 s and covers the whole round", () => {
    expect(rows[0]?.at).toBe(FIRST_ROW);
    expect(rows.at(-1)?.at ?? 0).toBeGreaterThan(ROUND_CAP);
    expect(rows.map((row) => row.id)).toEqual(rows.map((_, i) => i));
  });

  it("blocks one or two lanes, never all three, and spaces rows by at least the minimum gap", () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const list = generateRows(makeRng(seed));
      list.forEach((row, i) => {
        expect([1, 2, 3, 4, 5, 6]).toContain(row.mask);
        expect(freeLanes(row.mask).length).toBeGreaterThanOrEqual(1);
        const before = list[i - 1];
        if (before) expect(row.at - before.at).toBeGreaterThanOrEqual(MIN_GAP);
      });
    }
  });

  it("never forces a double lane change from any free lane", () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const list = generateRows(makeRng(seed));
      let before = [1];
      for (const row of list) {
        const free = freeLanes(row.mask);
        for (const from of before) {
          expect(free.some((to) => Math.abs(to - from) <= 1)).toBe(true);
        }
        before = free;
      }
    }
  });

  it("is the same for the same seed and differs between seeds", () => {
    expect(generateRows(makeRng(7))).toEqual(rows);
    expect(generateRows(makeRng(8))).not.toEqual(rows);
  });
});
