import { describe, expect, it } from "vitest";
import { MIN_POCKET, ROLLED_OBSTACLES, START_CLEARANCE } from "./constants";
import { KEEP_CLEAR, obstacleGap, pointGap, turn, turnObstacle, wallGap } from "./geometry";
import { makeRng } from "./helpers.testkit";
import type { Obstacle } from "./types";
import { buildYard, FALLBACK_LAYOUT, isFairLayout } from "./yard";

const bush = (x: number, y: number, size = 6): Obstacle => ({ kind: "bush", x, y, size });
const box = (x: number, y: number, size = 5): Obstacle => ({ kind: "box", x, y, size });

describe("53 crown chase: geometry", () => {
  it("turns a point and an obstacle half a turn around the yard's centre", () => {
    expect(turn({ x: 20, y: 30 })).toEqual({ x: 80, y: 130 });
    expect(turnObstacle(box(10, 20, 5))).toEqual(box(90, 140, 5));
    expect(turn(turn({ x: 3, y: 4 }))).toEqual({ x: 3, y: 4 });
  });

  it("measures the gap from a point to a bush and a box (negative inside)", () => {
    expect(pointGap(20, 0, bush(10, 0, 4))).toBe(6);
    expect(pointGap(0, 0, bush(2, 0, 4))).toBe(-2);
    expect(pointGap(20, 0, box(10, 0, 4))).toBe(6);
    expect(pointGap(20, 20, box(10, 10, 4))).toBeCloseTo(Math.hypot(6, 6), 9);
    expect(pointGap(11, 10, box(10, 10, 4))).toBe(0);
  });

  it("measures the gap between two obstacles of every kind pair", () => {
    expect(obstacleGap(bush(0, 0, 5), bush(20, 0, 5))).toBe(10);
    expect(obstacleGap(bush(0, 0, 5), box(20, 0, 5))).toBe(10);
    expect(obstacleGap(box(20, 0, 5), bush(0, 0, 5))).toBe(10);
    expect(obstacleGap(box(0, 0, 5), box(20, 0, 5))).toBe(10);
    expect(obstacleGap(box(0, 0, 5), box(13, 13, 5))).toBeCloseTo(Math.hypot(3, 3), 9);
  });

  it("measures the gap to the nearest wall", () => {
    expect(wallGap(bush(30, 40, 6))).toBe(24);
    expect(wallGap(box(95, 80, 5))).toBe(0);
    expect(wallGap(bush(50, 150, 6))).toBe(4);
  });
});

describe("53 crown chase: the yard", () => {
  it("is eight obstacles, the lower four a half turn of the upper four", () => {
    const yard = buildYard(makeRng(3));
    expect(yard).toHaveLength(2 * ROLLED_OBSTACLES);
    yard.slice(0, ROLLED_OBSTACLES).forEach((o, i) => {
      expect(yard[ROLLED_OBSTACLES + i]).toEqual(turnObstacle(o));
      expect(o.y).toBeLessThanOrEqual(80);
    });
  });

  it.each(
    Array.from({ length: 40 }, (_, i) => i + 1),
  )("is fair for seed %s: 12 units clear of starts and crown, no pocket under 14", (seed) => {
    const yard = buildYard(makeRng(seed));
    expect(isFairLayout(yard)).toBe(true);
    for (const o of yard) {
      for (const p of KEEP_CLEAR)
        expect(pointGap(p.x, p.y, o)).toBeGreaterThanOrEqual(START_CLEARANCE);
      expect(wallGap(o)).toBeGreaterThanOrEqual(MIN_POCKET);
    }
    yard.forEach((o, i) => {
      yard.slice(i + 1).forEach((other) => {
        expect(obstacleGap(o, other)).toBeGreaterThanOrEqual(MIN_POCKET);
      });
    });
  });

  it("comes from the seed: the same yard, a different one for another seed", () => {
    expect(buildYard(makeRng(9))).toEqual(buildYard(makeRng(9)));
    expect(buildYard(makeRng(9))).not.toEqual(buildYard(makeRng(10)));
  });

  it("mixes round bushes and square boxes across seeds", () => {
    const kinds = new Set(
      Array.from({ length: 10 }, (_, i) => buildYard(makeRng(i + 1))).flatMap((y) =>
        y.map((o) => o.kind),
      ),
    );
    expect(kinds).toEqual(new Set(["bush", "box"]));
  });

  it("has a fixed fallback yard that is itself fair, used when no roll works", () => {
    expect(isFairLayout(FALLBACK_LAYOUT)).toBe(true);
    expect(FALLBACK_LAYOUT).toHaveLength(8);
    expect(buildYard(makeRng(1), 0)).toBe(FALLBACK_LAYOUT);
    expect(buildYard(makeRng(1), 3, 0)).toBe(FALLBACK_LAYOUT);
  });

  it("rejects an unfair layout: a pocket, a start, the crown or a wall too close", () => {
    expect(isFairLayout([bush(30, 30, 5), bush(48, 30, 5)])).toBe(false);
    expect(isFairLayout([bush(50, 40, 5)])).toBe(false);
    expect(isFairLayout([bush(50, 90, 5)])).toBe(false);
    expect(isFairLayout([bush(8, 60, 5)])).toBe(false);
    expect(isFairLayout([bush(20, 60, 5), bush(70, 60, 5)])).toBe(true);
  });
});
