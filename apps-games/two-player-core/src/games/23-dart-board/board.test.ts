import { describe, expect, it } from "vitest";
import {
  distanceOf,
  pointOnSector,
  sectorAt,
  segmentAt,
  sightBase,
  swayAt,
  swayWidth,
} from "./board";
import { SECTOR_ORDER, SIGHT_MAX, SWAY_FRESH, SWAY_TIRED, TIRED_STEPS } from "./constants";
import { AIM_SPOTS, expectedUtility, FINISHES, fingerFor, SPREAD, utility } from "./plan";

describe("23 dart board: the board", () => {
  it("keeps our own ring order, clockwise from the top", () => {
    expect(SECTOR_ORDER).toHaveLength(20);
    expect([...SECTOR_ORDER].sort((a, b) => a - b)).toEqual(
      Array.from({ length: 20 }, (_, i) => i + 1),
    );
    expect(sectorAt({ x: 0, y: -10 })).toBe(20);
    // clockwise: just right of the top is 3, just left is 10
    expect(sectorAt(pointOnSector(1, 10))).toBe(3);
    expect(sectorAt(pointOnSector(19, 10))).toBe(10);
    expect(sectorAt({ x: 0, y: 10 })).toBe(SECTOR_ORDER[10]);
    for (let slot = 0; slot < 20; slot += 1) {
      expect(sectorAt(pointOnSector(slot, 15))).toBe(SECTOR_ORDER[slot]);
    }
  });

  it("scores the bull rings by distance", () => {
    expect(segmentAt({ x: 0, y: 0 })).toMatchObject({ ring: "bull", value: 50, sector: null });
    expect(segmentAt({ x: 1.6, y: 0 }).ring).toBe("bull");
    expect(segmentAt({ x: 1.7, y: 0 })).toMatchObject({ ring: "outer-bull", value: 25 });
    expect(segmentAt({ x: 0, y: 4 }).ring).toBe("outer-bull");
    expect(segmentAt({ x: 0, y: 4.1 }).ring).toBe("single");
  });

  it("scores singles, the treble ring and the double ring with their multipliers", () => {
    const top = (radius: number) => segmentAt({ x: 0, y: -radius });
    expect(top(10)).toMatchObject({ ring: "single", sector: 20, multiplier: 1, value: 20 });
    expect(top(22)).toMatchObject({ ring: "single", value: 20 });
    expect(top(22.1)).toMatchObject({ ring: "treble", multiplier: 3, value: 60 });
    expect(top(25)).toMatchObject({ ring: "treble", value: 60 });
    expect(top(25.1)).toMatchObject({ ring: "single", value: 20 });
    expect(top(36)).toMatchObject({ ring: "single", value: 20 });
    expect(top(36.1)).toMatchObject({ ring: "double", multiplier: 2, value: 40 });
    expect(top(40)).toMatchObject({ ring: "double", value: 40 });
    expect(top(40.1)).toMatchObject({ ring: "miss", value: 0, multiplier: 0, sector: null });
    expect(segmentAt({ x: 100, y: 100 }).value).toBe(0);
  });

  it("measures distance from the centre", () => {
    expect(distanceOf({ x: 3, y: 4 })).toBe(5);
  });
});

describe("23 dart board: the sight", () => {
  it("moves 0.6 of the finger and stops at the sight radius", () => {
    expect(sightBase(10, -20)).toEqual({ x: 6, y: -12 });
    const far = sightBase(300, 400);
    expect(Math.hypot(far.x, far.y)).toBeCloseTo(SIGHT_MAX, 9);
    expect(far.x / far.y).toBeCloseTo(0.75, 9);
  });

  it("grows the sway from fresh to tired over 4 s of holding and keeps it within the width", () => {
    expect(swayWidth(0)).toBe(SWAY_FRESH);
    expect(swayWidth(-5)).toBe(SWAY_FRESH);
    expect(swayWidth(TIRED_STEPS / 2)).toBeCloseTo((SWAY_FRESH + SWAY_TIRED) / 2, 9);
    expect(swayWidth(TIRED_STEPS)).toBe(SWAY_TIRED);
    expect(swayWidth(10 * TIRED_STEPS)).toBe(SWAY_TIRED);
    let biggest = 0;
    for (let age = 0; age < 600; age += 1) {
      const sway = swayAt({ x: 0.3, y: 1.1 }, age, 0);
      biggest = Math.max(biggest, Math.abs(sway.x), Math.abs(sway.y));
    }
    expect(biggest).toBeLessThanOrEqual(SWAY_FRESH + 1e-9);
    expect(biggest).toBeGreaterThan(SWAY_FRESH * 0.9);
  });

  it("is a pair of slow waves with different periods", () => {
    const zero = swayAt({ x: 0, y: 0 }, 0, 0);
    expect(zero).toEqual({ x: 0, y: 0 });
    const quarterX = swayAt({ x: 0, y: 0 }, 22.5, 0);
    expect(quarterX.x).toBeCloseTo(SWAY_FRESH, 6);
    expect(Math.abs(quarterX.y)).toBeLessThan(SWAY_FRESH);
  });
});

describe("23 dart board: bot planning helpers", () => {
  it("offers every sector at four rings plus both bull rings", () => {
    expect(AIM_SPOTS).toHaveLength(20 * 4 + 2);
    expect(segmentAt(AIM_SPOTS[AIM_SPOTS.length - 1] as { x: number; y: number }).ring).toBe(
      "bull",
    );
    expect(segmentAt(AIM_SPOTS[AIM_SPOTS.length - 2] as { x: number; y: number }).ring).toBe(
      "outer-bull",
    );
    for (const spot of AIM_SPOTS) expect(segmentAt(spot).ring).not.toBe("miss");
  });

  it("knows the scores one dart can finish", () => {
    for (const value of [1, 20, 22, 40, 21, 60, 25, 50]) expect(FINISHES.has(value)).toBe(true);
    for (const value of [23, 41, 59, 61, 0]) expect(FINISHES.has(value)).toBe(false);
  });

  it("weighs a finish above everything, a bust below nothing, and an easy leave above a hard one", () => {
    const t20 = segmentAt(pointOnSector(0, 23.5));
    const s20 = segmentAt(pointOnSector(0, 10));
    expect(utility(t20, { remaining: 60, turnScore: 0 })).toBe(1000);
    expect(utility(t20, { remaining: 50, turnScore: 40 })).toBe(-100);
    // 100 - 60 leaves the finishable 40; 100 - 20 leaves 80, not a one-dart finish
    expect(utility(t20, { remaining: 100, turnScore: 0 })).toBeGreaterThan(
      utility(s20, { remaining: 100, turnScore: 0 }),
    );
    // a leave of 43 is awkward (no single segment makes it) and no more than 60 away
    expect(utility(s20, { remaining: 63, turnScore: 0 })).toBe(20 - 6);
    expect(utility(s20, { remaining: 200, turnScore: 0 })).toBe(20);
  });

  it("averages the utility over the scatter around a spot", () => {
    const total = SPREAD.reduce((sum, s) => sum + s.weight, 0);
    expect(total).toBe(2 + 8 + 4);
    const bull = { x: 0, y: 0 };
    const sharp = expectedUtility(bull, 0, { remaining: 50, turnScore: 0 });
    expect(sharp).toBe(1000);
    expect(expectedUtility(bull, 3, { remaining: 50, turnScore: 0 })).toBeLessThan(sharp);
  });

  it("finds the finger offset for a sight point", () => {
    expect(fingerFor({ x: 6, y: -3 })).toEqual({ dx: 10, dy: -5 });
  });
});
