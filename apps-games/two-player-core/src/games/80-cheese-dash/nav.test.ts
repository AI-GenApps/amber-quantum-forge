import { describe, expect, it } from "vitest";
import { YARD_H, YARD_W } from "./constants";
import { fresh } from "./helpers.testkit";
import { bearingTo, cornerAround, crossesStrip, escapePoint, inStrip, stripOf } from "./nav";
import { pawStrip } from "./paws";
import type { PawView } from "./types";

const strip = pawStrip({ id: 0, side: "left", y: 300, born: 0, hit: [] });
const mouse = { ...fresh().mice.p1, x: 100, y: 300 };

describe("80 cheese dash: navigation helpers", () => {
  it("builds the strip of a paw view and tests points against it", () => {
    const view: PawView = {
      id: 0,
      side: "left",
      y: 300,
      phase: "telegraph",
      age: 0,
      remaining: 108,
      head: null,
    };
    expect(stripOf(view)).toEqual(strip);
    expect(inStrip({ x: 100, y: 300 }, strip)).toBe(true);
    expect(inStrip({ x: 100, y: 100 }, strip)).toBe(false);
    expect(inStrip({ x: 340, y: 300 }, strip)).toBe(false);
  });

  it("escapes out of a strip toward the nearer side that has room", () => {
    const up = escapePoint({ ...mouse, y: 290 }, strip);
    expect(up.y).toBeLessThan(strip.y0);
    const down = escapePoint({ ...mouse, y: 320 }, strip);
    expect(down.y).toBeGreaterThan(strip.y1);
    const top = pawStrip({ id: 1, side: "left", y: 60, born: 0, hit: [] });
    expect(escapePoint({ ...mouse, y: 60 }, top).y).toBeGreaterThan(top.y1);
    const bottom = pawStrip({ id: 2, side: "right", y: YARD_H - 60, born: 0, hit: [] });
    expect(escapePoint({ ...mouse, y: YARD_H - 60 }, bottom).y).toBeLessThan(bottom.y0);
  });

  it("sees a straight run through a strip and routes round the nearest corner", () => {
    const from = { x: 20, y: 120 };
    const to = { x: 20, y: 520 };
    expect(crossesStrip(from, to, strip)).toBe(true);
    expect(crossesStrip({ x: 300, y: 100 }, { x: 300, y: 520 }, strip)).toBe(false);
    const corner = cornerAround({ x: 300, y: 120 }, { x: 300, y: 520 }, strip);
    expect(corner.x).toBeGreaterThan(strip.x1 - 1);
    expect(corner.x).toBeLessThanOrEqual(YARD_W);
    expect(inStrip(corner, strip)).toBe(false);
  });

  it("measures the bearing clockwise from +x on screen", () => {
    expect(bearingTo(mouse, { x: 200, y: 300 })).toBeCloseTo(0, 9);
    expect(bearingTo(mouse, { x: 100, y: 400 })).toBeCloseTo(90, 9);
    expect(bearingTo(mouse, { x: 0, y: 300 })).toBeCloseTo(180, 9);
  });
});
