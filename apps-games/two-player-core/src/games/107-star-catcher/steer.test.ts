import type { Rng } from "@web-games/kit";
import { describe, expect, it } from "vitest";
import { comet, hole, quiet } from "./helpers.testkit";
import { core } from "./index";
import { blocker, contested, MIDDLE, STAR_REACTION, STAR_STEER, wanted, waypoint } from "./steer";
import type { Mover, StarCatcherView, StarState } from "./types";

const calm = { float: () => 0, next: () => 0.5, chance: () => false } as unknown as Rng;

const viewWith = (
  holes: readonly Mover[],
  own = { x: 50, y: 130 },
  rival = { x: 50, y: 30 },
): StarCatcherView =>
  core.view(
    quiet({ holes, comets: { p1: comet(own), p2: comet(rival) } } as Partial<StarState>),
    "p1",
  );

describe("107 star catcher bot: steering", () => {
  it("gets quicker, steadier and more careful with the level", () => {
    expect(STAR_REACTION[1].meanTicks).toBeGreaterThan(STAR_REACTION[2].meanTicks);
    expect(STAR_REACTION[2].meanTicks).toBeGreaterThan(STAR_REACTION[3].meanTicks);
    expect(STAR_REACTION[3].meanTicks).toBeGreaterThanOrEqual(8);
    expect(STAR_STEER[1].noise).toBeGreaterThan(STAR_STEER[2].noise);
    expect(STAR_STEER[2].noise).toBeGreaterThan(STAR_STEER[3].noise);
    expect(STAR_STEER[1].turn).toBeLessThan(STAR_STEER[3].turn);
    expect(STAR_STEER[1].margin).toBeLessThan(0);
    expect(STAR_STEER[3].plans).toBe(true);
    expect(STAR_STEER[2].plans).toBe(false);
  });

  it("finds the nearest hole in the way of a straight run", () => {
    const near = hole(50, 100);
    const far = hole(50, 60);
    expect(blocker({ x: 50, y: 130 }, { x: 50, y: 30 }, [far, near], 10)).toBe(near);
    expect(blocker({ x: 50, y: 130 }, { x: 50, y: 30 }, [hole(90, 80)], 10)).toBeNull();
    expect(blocker({ x: 50, y: 130 }, { x: 50, y: 30 }, [], 10)).toBeNull();
  });

  it("heads straight for the target when nothing is in the way, or when it ignores holes", () => {
    const view = viewWith([hole(50, 100)]);
    expect(waypoint(view, { x: 50, y: 30 }, STAR_STEER[1])).toEqual({ x: 50, y: 30 });
    expect(waypoint(viewWith([hole(90, 100)]), { x: 50, y: 30 }, STAR_STEER[2])).toEqual({
      x: 50,
      y: 30,
    });
  });

  it("bends around a hole by its margin", () => {
    const view = viewWith([hole(52, 100)]);
    const point = waypoint(view, { x: 50, y: 30 }, STAR_STEER[2]);
    expect(Math.hypot(point.x - 52, point.y - 100)).toBeCloseTo(8 + 12 + 2, 6);
    expect(point.x).not.toBe(50);
    const dead = viewWith([hole(50, 100)]);
    const around = waypoint(dead, { x: 50, y: 30 }, STAR_STEER[3]);
    expect(Math.hypot(around.x - 50, around.y - 100)).toBeCloseTo(8 + 10 + 2, 6);
  });

  it("says a star behind a hole is contested only when the rival is closer", () => {
    const view = viewWith([hole(50, 100)], { x: 50, y: 130 }, { x: 90, y: 150 });
    expect(contested(view, { x: 50, y: 60 })).toBe(false);
    const rivalNear = viewWith([hole(50, 100)], { x: 50, y: 130 }, { x: 50, y: 62 });
    expect(contested(rivalNear, { x: 50, y: 60 })).toBe(true);
    expect(
      contested(viewWith([hole(90, 100)], { x: 50, y: 130 }, { x: 50, y: 62 }), { x: 50, y: 60 }),
    ).toBe(false);
  });

  it("steers up the screen toward a star ahead, with a unit stick", () => {
    const want = wanted(viewWith([hole(90, 100)]), { x: 50, y: 30 }, STAR_STEER[3], calm);
    expect(want.x).toBeCloseTo(0, 6);
    expect(want.y).toBeCloseTo(-1, 6);
    const sideways = wanted(viewWith([hole(90, 100)]), { x: 90, y: 130 }, STAR_STEER[2], calm);
    expect(sideways).toEqual({ x: 1, y: 0 });
  });

  it("adds noise, and keeps the stick inside the unit circle", () => {
    const noisy = { float: () => 0.15, next: () => 0.5, chance: () => false } as unknown as Rng;
    const want = wanted(viewWith([hole(90, 100)]), { x: 50, y: 30 }, STAR_STEER[1], noisy);
    expect(Math.hypot(want.x, want.y)).toBeLessThanOrEqual(1 + 1e-9);
    expect(want.x).not.toBe(0);
    const small = { float: () => 0.05, next: () => 0.5, chance: () => false } as unknown as Rng;
    const near = wanted(viewWith([hole(90, 100)]), { x: 50, y: 129.9 }, STAR_STEER[1], small);
    expect(Math.hypot(near.x, near.y)).toBeLessThanOrEqual(1 + 1e-9);
  });

  it("brakes near a hole on easy and backs off it at medium and hard", () => {
    const close = viewWith([hole(50, 121)], { x: 50, y: 130 });
    expect(wanted(close, { x: 50, y: 30 }, STAR_STEER[1], calm)).toEqual({ x: 0, y: 0 });
    const medium = wanted(close, { x: 50, y: 30 }, STAR_STEER[2], calm);
    expect(medium.y).toBeGreaterThan(0);
    const hard = wanted(close, { x: 50, y: 30 }, STAR_STEER[3], calm);
    expect(hard.y).toBeGreaterThan(0);
  });

  it("leans away from a hole's pull when it plans for it", () => {
    const view = viewWith([hole(65, 125)], { x: 50, y: 130 });
    const plain = wanted(view, { x: 50, y: 30 }, { ...STAR_STEER[3], plans: false }, calm);
    const planned = wanted(view, { x: 50, y: 30 }, STAR_STEER[3], calm);
    expect(planned.x).toBeLessThan(plain.x);
  });

  it("finds the middle of its field", () => {
    expect(MIDDLE(viewWith([]))).toEqual({ x: 50, y: 80 });
  });
});
