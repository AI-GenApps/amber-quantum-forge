import { describe, expect, it } from "vitest";
import type { Surface, WorldCircle } from "./geometry";
import { type Body, resolvePair, resolveStatic } from "./solver";

const body = (patch: Partial<Body> = {}): Body => ({
  x: 0,
  y: 0,
  a: 0,
  vx: 0,
  vy: 0,
  w: 0,
  ...patch,
});

const circle = (patch: Partial<WorldCircle> = {}): WorldCircle => ({
  x: 0,
  y: -5,
  rx: 0,
  ry: -5,
  r: 3,
  kind: "wheel",
  ...patch,
});

const floor = (patch: Partial<Surface> = {}): Surface => ({
  depth: 0.5,
  nx: 0,
  ny: 1,
  vx: 0,
  vy: 0,
  plank: false,
  arm: 0,
  ...patch,
});

describe("98 Car Clash solver against a surface", () => {
  it("pushes the car out and stops a fall, with a small bounce from a hard one", () => {
    const soft = body({ vy: -4 });
    expect(resolveStatic(soft, circle(), floor())).toBeCloseTo(4, 9);
    expect(soft.y).toBeCloseTo(0.4, 9);
    expect(soft.vy).toBeCloseTo(0, 9);
    const hard = body({ vy: -30 });
    expect(resolveStatic(hard, circle(), floor())).toBeCloseTo(30, 9);
    expect(hard.vy).toBeCloseTo(3, 9);
  });

  it("leaves a car that is already moving away", () => {
    const rising = body({ vy: 10 });
    expect(resolveStatic(rising, circle(), floor())).toBe(0);
    expect(rising.vy).toBe(10);
    expect(rising.y).toBeCloseTo(0.4, 9);
  });

  it("lets wheels roll but makes the hull scrape", () => {
    const wheel = body({ vx: 20, vy: -10 });
    resolveStatic(wheel, circle({ kind: "wheel" }), floor());
    expect(wheel.vx).toBe(20);
    const hull = body({ vx: 20, vy: -10 });
    resolveStatic(hull, circle({ kind: "hull" }), floor());
    expect(hull.vx).toBeLessThan(20);
    expect(hull.vx).toBeGreaterThan(0);
  });

  it("spins a car hit off its centre and follows a moving surface", () => {
    const off = body({ vy: -20 });
    resolveStatic(off, circle({ rx: 4, x: 4 }), floor());
    expect(off.w).not.toBe(0);
    const carried = body({ vy: 0 });
    resolveStatic(carried, circle(), floor({ vy: 8 }));
    expect(carried.vy).toBeGreaterThan(0);
  });
});

describe("98 Car Clash solver between cars", () => {
  const left = (patch: Partial<WorldCircle> = {}) => circle({ x: 0, y: 0, rx: 0, ry: 0, ...patch });
  const right = (patch: Partial<WorldCircle> = {}) =>
    circle({ x: 5, y: 0, rx: 0, ry: 0, ...patch });

  it("does nothing for circles that are apart", () => {
    const a = body();
    const b = body({ x: 20 });
    expect(resolvePair(a, left(), b, right({ x: 20 }))).toEqual({ closing: 0 });
    expect(a.x).toBe(0);
  });

  it("pushes overlapping circles apart and bounces ones that are closing", () => {
    const a = body({ vx: 20 });
    const b = body({ x: 5, vx: -20 });
    const result = resolvePair(a, left(), b, right());
    expect(result.closing).toBeCloseTo(40, 9);
    expect(a.x).toBeLessThan(0);
    expect(b.x).toBeGreaterThan(5);
    expect(a.vx).toBeLessThan(20);
    expect(b.vx).toBeGreaterThan(-20);
    expect(a.vx).toBeCloseTo(-b.vx, 9);
  });

  it("only separates circles that are already moving apart", () => {
    const a = body({ vx: -5 });
    const b = body({ x: 5, vx: 5 });
    expect(resolvePair(a, left(), b, right())).toEqual({ closing: 0 });
    expect(a.vx).toBe(-5);
    expect(a.x).toBeLessThan(0);
  });

  it("copes with circles exactly on top of each other", () => {
    const a = body();
    const b = body();
    expect(() => resolvePair(a, left(), b, left())).not.toThrow();
    expect(b.y).toBeGreaterThan(a.y);
  });
});
