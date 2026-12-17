import { describe, expect, it } from "vitest";
import { addBox, addCircle, addSegment, canCollide, contactBetween } from "../index";
import { makeWorld } from "./helpers";

const world = () => makeWorld({ seed: 1 });

describe("contactBetween", () => {
  it("circle vs circle: normal from a to b and depth", () => {
    const w = world();
    const a = addCircle(w, "dynamic", 5, { x: 0, y: 0 });
    const b = addCircle(w, "dynamic", 5, { x: 8, y: 0 });
    const far = addCircle(w, "dynamic", 5, { x: 30, y: 0 });
    expect(contactBetween(a, b)).toEqual({ nx: 1, ny: 0, depth: 2 });
    expect(contactBetween(b, a)).toEqual({ nx: -1, ny: 0, depth: 2 });
    expect(contactBetween(a, far)).toBeNull();
  });

  it("circle vs circle with identical centres picks a stable normal", () => {
    const w = world();
    const a = addCircle(w, "dynamic", 5);
    const b = addCircle(w, "dynamic", 5);
    expect(contactBetween(a, b)).toEqual({ nx: 0, ny: -1, depth: 10 });
  });

  it("circle vs box: face, corner and centre-inside cases in both argument orders", () => {
    const w = world();
    const box = addBox(w, "static", 10, 10, { x: 0, y: 0 });
    const face = addCircle(w, "dynamic", 4, { x: 12, y: 0 });
    const corner = addCircle(w, "dynamic", 4, { x: 12, y: 12 });
    const clear = addCircle(w, "dynamic", 4, { x: 12, y: 12 + 10 });
    expect(contactBetween(box, face)).toEqual({ nx: 1, ny: 0, depth: 2 });
    expect(contactBetween(face, box)).toEqual({ nx: -1, ny: 0, depth: 2 });
    const diag = contactBetween(box, corner);
    expect(diag?.nx).toBeCloseTo(Math.SQRT1_2);
    expect(diag?.ny).toBeCloseTo(Math.SQRT1_2);
    expect(diag?.depth).toBeCloseTo(4 - Math.hypot(2, 2));
    expect(contactBetween(box, clear)).toBeNull();
    for (const [x, y, nx, ny] of [
      [-8, 0, -1, 0],
      [8, 1, 1, 0],
      [1, -8, 0, -1],
      [1, 8, 0, 1],
    ] as const) {
      const inside = addCircle(w, "dynamic", 1, { x, y });
      const hit = contactBetween(box, inside);
      expect([hit?.nx, hit?.ny]).toEqual([nx, ny]);
      expect(hit?.depth).toBe(3);
    }
  });

  it("circle vs segment: side, end cap, miss and centre-on-wall", () => {
    const w = world();
    const wall = addSegment(w, 0, 0, 100, 0);
    const above = addCircle(w, "dynamic", 5, { x: 50, y: -3 });
    const below = addCircle(w, "dynamic", 5, { x: 50, y: 3 });
    const cap = addCircle(w, "dynamic", 5, { x: 103, y: 0 });
    const miss = addCircle(w, "dynamic", 5, { x: 50, y: -20 });
    expect(contactBetween(wall, above)).toEqual({ nx: 0, ny: -1, depth: 2 });
    expect(contactBetween(above, wall)).toEqual({ nx: 0, ny: 1, depth: 2 });
    expect(contactBetween(wall, below)).toEqual({ nx: 0, ny: 1, depth: 2 });
    expect(contactBetween(wall, cap)?.nx).toBe(1);
    expect(contactBetween(wall, miss)).toBeNull();
    const on = addCircle(w, "dynamic", 5, { x: 50, y: 0 });
    expect(contactBetween(wall, on)).toEqual({ nx: 0, ny: 1, depth: 5 });
  });

  it("circle on a zero-length segment falls back to the default normal", () => {
    const w = world();
    const dot = addSegment(w, 10, 10, 10, 10);
    const ball = addCircle(w, "dynamic", 5, { x: 10, y: 10 });
    expect(contactBetween(dot, ball)).toEqual({ nx: 0, ny: -1, depth: 5 });
  });

  it("box vs box resolves along the shallow axis", () => {
    const w = world();
    const a = addBox(w, "dynamic", 5, 5, { x: 0, y: 0 });
    const side = addBox(w, "dynamic", 5, 5, { x: 8, y: 1 });
    const under = addBox(w, "dynamic", 5, 5, { x: -1, y: -8 });
    const apart = addBox(w, "dynamic", 5, 5, { x: 20, y: 0 });
    expect(contactBetween(a, side)).toEqual({ nx: 1, ny: 0, depth: 2 });
    expect(contactBetween(a, under)).toEqual({ nx: 0, ny: -1, depth: 2 });
    expect(contactBetween(side, a)).toEqual({ nx: -1, ny: 0, depth: 2 });
    expect(contactBetween(a, apart)).toBeNull();
  });

  it("box vs segment: floor, wall, diagonal, misses and a degenerate segment", () => {
    const w = world();
    const floor = addSegment(w, -100, 0, 100, 0);
    const wall = addSegment(w, 0, -100, 0, 100);
    const slope = addSegment(w, -50, 50, 50, -50);
    const above = addBox(w, "dynamic", 5, 5, { x: 10, y: -3 });
    const below = addBox(w, "dynamic", 5, 5, { x: 10, y: 3 });
    const right = addBox(w, "dynamic", 5, 5, { x: 3, y: 60 });
    const left = addBox(w, "dynamic", 5, 5, { x: -3, y: 60 });
    const far = addBox(w, "dynamic", 5, 5, { x: 10, y: -30 });
    const pastEnd = addBox(w, "dynamic", 5, 5, { x: 150, y: 0 });
    const onSlope = addBox(w, "dynamic", 5, 5, { x: 1, y: 1 });
    const dot = addSegment(w, 0, 0, 0, 0);
    expect(contactBetween(floor, above)).toEqual({ nx: 0, ny: -1, depth: 2 });
    expect(contactBetween(above, floor)).toEqual({ nx: 0, ny: 1, depth: 2 });
    expect(contactBetween(floor, below)).toEqual({ nx: 0, ny: 1, depth: 2 });
    expect(contactBetween(wall, right)).toEqual({ nx: 1, ny: 0, depth: 2 });
    expect(contactBetween(wall, left)).toEqual({ nx: -1, ny: 0, depth: 2 });
    expect(contactBetween(floor, far)).toBeNull();
    expect(contactBetween(floor, pastEnd)).toBeNull();
    expect(contactBetween(dot, above)).toBeNull();
    const diag = contactBetween(slope, onSlope);
    expect(diag?.depth).toBeGreaterThan(0);
    expect(Math.abs(diag?.nx ?? 0)).toBeCloseTo(Math.SQRT1_2);
    // Box clear of the diagonal's bounding box overlap but beyond the segment line: separated by the normal axis.
    const beyond = addBox(w, "dynamic", 5, 5, { x: 40, y: 40 });
    expect(contactBetween(slope, beyond)).toBeNull();
  });

  it("segments never collide with segments", () => {
    const w = world();
    const s1 = addSegment(w, -10, 0, 10, 0);
    const s2 = addSegment(w, 0, -10, 0, 10);
    expect(contactBetween(s1, s2)).toBeNull();
  });
});

describe("canCollide", () => {
  it("skips immovable pairs and honours group and mask filters", () => {
    const w = world();
    const wall = addSegment(w, 0, 0, 1, 0);
    const wall2 = addSegment(w, 0, 0, 1, 0);
    const ball = addCircle(w, "dynamic", 1);
    const ghost = addCircle(w, "dynamic", 1, { group: 2, mask: 2 });
    const oneWay = addCircle(w, "dynamic", 1, { group: 1, mask: 0 });
    expect(canCollide(wall, wall2)).toBe(false);
    expect(canCollide(wall, ball)).toBe(true);
    expect(canCollide(ball, ghost)).toBe(false);
    expect(canCollide(ball, oneWay)).toBe(false);
  });
});
