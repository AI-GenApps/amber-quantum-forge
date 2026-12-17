import { describe, expect, it } from "vitest";
import { PLATFORM_TOP } from "./constants";
import { landOn, obstacles } from "./landing";
import { cubTower, piece } from "./test-helpers";

describe("19 Critter Stack landing geometry", () => {
  it("lands a box flat on the platform with its whole base as support", () => {
    const spot = landOn([], "bun", 60, 0, 40);
    expect(spot.landed).toBe(true);
    expect(spot.y).toBeCloseTo(PLATFORM_TOP - 4);
    expect(spot.width).toBeCloseTo(16);
    expect(spot.margin).toBeCloseTo(8);
    expect(spot.flatness).toBe(0);
    expect(spot.topSpread).toBeCloseTo(0);
  });

  it("scores a box on its corner as a narrow, wobbly support", () => {
    const diamond = landOn([], "cub", 60, 1, 40);
    expect(diamond.width).toBeLessThan(1);
    expect(diamond.margin).toBeLessThan(1);
    expect(diamond.topSpread).toBeGreaterThan(5);
  });

  it("misses when the piece falls beside the platform", () => {
    const spot = landOn([], "cub", 100, 0, 40);
    expect(spot.landed).toBe(false);
    expect(spot.margin).toBeLessThan(0);
    const half = landOn([], "cub", 90, 0, 40);
    expect(half.landed).toBe(true);
    expect(half.margin).toBeLessThan(0);
  });

  it("lands on the highest thing below it, here a tower of boxes", () => {
    const spot = landOn(cubTower(3), "cub", 60, 0, 0);
    expect(spot.y).toBeCloseTo(94.5 - 3 * 11);
    expect(obstacles(cubTower(3))).toHaveLength(4);
  });

  it("calls a circle safe on flat ground and in a dip, and unsafe on a hump or a shoulder", () => {
    const flat = landOn([], "puff", 60, 0, 40);
    expect(flat.margin).toBe(6);
    expect(flat.width).toBe(12);
    const hump = landOn([piece(0, "wedge", 60, 96.3)], "puff", 60, 0, 40);
    expect(hump.margin).toBeLessThan(0);
    const dip = landOn([piece(0, "cub", 44, 94.5), piece(1, "cub", 68, 94.5)], "puff", 56, 0, 40);
    expect(dip.margin).toBeGreaterThan(0);
    const shoulder = landOn([piece(0, "puff", 70, 95)], "puff", 76, 0, 40);
    expect(shoulder.margin).toBeLessThan(0);
    const overEdge = landOn([], "puff", 90, 0, 40);
    expect(overEdge.margin).toBeLessThan(0);
  });

  it("reports an uneven surface as a large flatness", () => {
    const bumpy = landOn([piece(0, "cub", 52, 94.5)], "bun", 58, 0, 20);
    expect(bumpy.flatness).toBeGreaterThan(4);
    expect(bumpy.margin).toBeLessThan(landOn([], "bun", 58, 0, 20).margin);
  });
});
