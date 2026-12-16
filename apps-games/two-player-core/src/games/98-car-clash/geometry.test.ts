import { describe, expect, it } from "vitest";
import {
  ARENA_CORNER,
  ARENA_HEIGHT,
  ARENA_LENGTH,
  PLANK_PIVOT_X,
  PLANK_PIVOT_Y,
  PLANK_RADIUS,
} from "./constants";
import { carFromWorld, carToWorld, carView, plankFromWorld } from "./frame";
import {
  arenaContact,
  CAR_CIRCLES,
  circlesOf,
  headingOf,
  headOf,
  localToWorld,
  plankContact,
} from "./geometry";
import { fresh } from "./testkit";

const upright = { x: 50, y: 5.5, a: 0, facing: 1 } as const;

describe("98 Car Clash car geometry", () => {
  it("places two wheels, three hull circles and one head on the car", () => {
    const circles = circlesOf(upright);
    expect(circles).toHaveLength(CAR_CIRCLES.length);
    expect(circles.filter((c) => c.kind === "wheel")).toHaveLength(2);
    expect(circles.filter((c) => c.kind === "hull")).toHaveLength(3);
    expect(circles.filter((c) => c.kind === "head")).toHaveLength(1);
    const bottom = Math.min(...circles.map((c) => c.y - c.r));
    expect(bottom).toBeCloseTo(0, 6);
    expect(headOf(upright)).toEqual({ x: 50, y: 12 });
  });

  it("mirrors a car that faces left and turns it with its angle", () => {
    const front = circlesOf(upright).find((c) => c.kind === "wheel" && c.rx > 0);
    const left = circlesOf({ ...upright, facing: -1 }).find((c) => c.kind === "wheel" && c.rx < 0);
    expect(front?.rx).toBe(5);
    expect(left?.rx).toBe(-5);
    expect(headOf({ ...upright, facing: -1 }).x).toBeCloseTo(50, 9);
    const turned = headOf({ ...upright, a: Math.PI });
    expect(turned.y).toBeCloseTo(5.5 - 6.5, 6);
    const quarter = localToWorld({ ...upright, a: Math.PI / 2 }, 1, 0);
    expect(quarter.rx).toBeCloseTo(0, 9);
    expect(quarter.ry).toBeCloseTo(1, 9);
  });

  it("heads where the car faces", () => {
    expect(headingOf(upright)).toEqual({ x: 1, y: 0 });
    const left = headingOf({ ...upright, facing: -1 });
    expect(left.x).toBe(-1);
    const up = headingOf({ ...upright, a: Math.PI / 2 });
    expect(up.y).toBeCloseTo(1, 9);
  });
});

describe("98 Car Clash arena", () => {
  it("is open in the middle and pushes back at the floor, ceiling and end walls", () => {
    expect(arenaContact(70, 35, 3)).toBeNull();
    const floor = arenaContact(70, 2, 3);
    expect(floor).toMatchObject({ nx: -0, ny: 1, plank: false });
    expect(floor?.depth).toBeCloseTo(1, 9);
    const ceiling = arenaContact(70, ARENA_HEIGHT - 1, 3);
    expect(ceiling?.ny).toBe(-1);
    expect(ceiling?.depth).toBeCloseTo(2, 9);
    const left = arenaContact(1, 35, 3);
    expect(left?.nx).toBe(1);
    const right = arenaContact(ARENA_LENGTH - 1, 35, 3);
    expect(right?.nx).toBe(-1);
    const deep = arenaContact(70, -4, 3);
    expect(deep?.ny).toBe(1);
    expect(deep?.depth).toBeCloseTo(7, 9);
  });

  it("rounds the corners with a radius of 20", () => {
    const corner = arenaContact(1.5, 1.5, 2);
    expect(corner).not.toBeNull();
    expect(corner?.nx).toBeGreaterThan(0.3);
    expect(corner?.ny).toBeGreaterThan(0.3);
    expect(Math.hypot(corner?.nx ?? 0, corner?.ny ?? 0)).toBeCloseTo(1, 9);
    // The straight edge ends where the corner begins.
    expect(arenaContact(ARENA_CORNER, 1, 2)?.ny).toBe(1);
    const far = arenaContact(ARENA_CORNER - 12, ARENA_CORNER - 12, 2);
    expect(far).toBeNull();
    const top = arenaContact(ARENA_LENGTH - 2, ARENA_HEIGHT - 2, 2);
    expect(top?.nx).toBeLessThan(0);
    expect(top?.ny).toBeLessThan(0);
  });
});

describe("98 Car Clash plank", () => {
  it("is a segment on a pivot that circles can stand on", () => {
    expect(plankContact(0, 0, 70, 40, 3)).toBeNull();
    const top = plankContact(0, 0, 80, PLANK_PIVOT_Y + PLANK_RADIUS + 2, 3);
    expect(top).toMatchObject({ plank: true, nx: 0 });
    expect(top?.ny).toBeCloseTo(1, 9);
    expect(top?.depth).toBeCloseTo(1, 9);
    expect(top?.arm).toBeCloseTo(10, 9);
    const under = plankContact(0, 0, 80, PLANK_PIVOT_Y - PLANK_RADIUS - 2, 3);
    expect(under?.ny).toBeCloseTo(-1, 9);
  });

  it("tilts with its angle and moves with its spin", () => {
    const tilted = plankContact(0.3, 0, 70, PLANK_PIVOT_Y + 4, 3);
    expect(tilted?.nx).toBeCloseTo(-Math.sin(0.3), 9);
    expect(tilted?.ny).toBeCloseTo(Math.cos(0.3), 9);
    const moving = plankContact(0, 0.5, 80, PLANK_PIVOT_Y + 4, 3);
    expect(moving?.vy).toBeCloseTo(0.5 * 10, 9);
    expect(moving?.vx).toBeCloseTo(0, 9);
    const end = plankContact(0, 0, PLANK_PIVOT_X + 25 + 3, PLANK_PIVOT_Y, 3);
    expect(end?.arm).toBe(25);
    expect(end?.nx).toBeCloseTo(1, 9);
    const exact = plankContact(0, 0, PLANK_PIVOT_X, PLANK_PIVOT_Y, 3);
    expect(exact?.ny).toBeCloseTo(1, 9);
  });
});

describe("98 Car Clash views and frames", () => {
  it("mirrors a car and the plank for seat 2", () => {
    const state = fresh();
    const car = { ...state.cars.p1, x: 30, a: 0.4, vx: 12, w: -1 };
    const mirrored = carFromWorld("p2", car);
    expect(mirrored).toMatchObject({ x: 110, a: -0.4, vx: -12, w: 1, facing: -1 });
    expect(carToWorld("p2", mirrored)).toMatchObject({ x: 30, a: 0.4, facing: 1 });
    expect(carFromWorld("p1", car)).toBe(car);
    expect(plankFromWorld("p2", { angle: 0.2, spin: 1 })).toEqual({ angle: -0.2, spin: -1 });
    const plank = { angle: 0.2, spin: 1 };
    expect(plankFromWorld("p1", plank)).toBe(plank);
  });

  it("shows the second seat its own car facing right", () => {
    const state = fresh();
    const mine = carView("p2", state.cars.p2);
    expect(mine.facing).toBe(1);
    expect(mine.x).toBeCloseTo(30, 9);
    expect(mine.head.y).toBeCloseTo(12, 9);
    expect(carView("p1", state.cars.p2).x).toBe(110);
  });
});
