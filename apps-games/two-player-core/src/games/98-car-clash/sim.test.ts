import { describe, expect, it } from "vitest";
import {
  DRIVE_BRAKE,
  DRIVE_SPEED,
  FLIP_TICKS,
  HEAD_COOLDOWN_TICKS,
  JUMP_LOCK_TICKS,
  JUMP_SPEED,
  REST_HEIGHT,
} from "./constants";
import { stepWorld } from "./sim";
import { drive, fresh, jump, send, wait, withCar } from "./testkit";
import type { Car, CarState } from "./types";

const run = (state: CarState, steps: number) => {
  let cars = state.cars;
  let plank = state.plank;
  let scored: readonly string[] = [];
  for (let i = 0; i < steps; i += 1) {
    const next = stepWorld(cars, plank);
    cars = next.cars;
    plank = next.plank;
    scored = [...scored, ...next.scored];
  }
  return { cars, plank, scored };
};

describe("98 Car Clash driving", () => {
  it("rests on its wheels and accelerates at 60 up to 45 units a second", () => {
    const rest = run(fresh(), 30);
    expect(rest.cars.p1.y).toBeCloseTo(REST_HEIGHT, 1);
    expect(rest.cars.p1.grounded).toBe(true);
    expect(rest.cars.p1.vx).toBe(0);
    const start = send(fresh(), "p1", drive("p1", true));
    const early = run(start, 10);
    expect(early.cars.p1.vx).toBeCloseTo(10, 1);
    const open = withCar(start, "p1", { x: 20 });
    const fast = run(open, 25);
    expect(fast.cars.p1.vx).toBeLessThanOrEqual(DRIVE_SPEED + 1e-6);
    expect(fast.cars.p1.vx).toBeGreaterThan(20);
  });

  it("brakes at 30 units a second squared when the button is up, and drives left for seat 2", () => {
    const rolling = withCar(fresh(), "p1", { x: 22, vx: 30 });
    const braked = run(rolling, 30);
    expect(braked.cars.p1.vx).toBeGreaterThan(30 - DRIVE_BRAKE * 0.5 - 0.5);
    expect(braked.cars.p1.vx).toBeLessThan(30 - DRIVE_BRAKE * 0.5 + 2);
    const stopped = run(rolling, 80);
    expect(Math.abs(stopped.cars.p1.vx)).toBeLessThan(1e-6);
    const left = run(send(fresh(), "p2", drive("p2", true)), 10);
    expect(left.cars.p2.vx).toBeLessThan(-9);
  });

  it("does not drive in the air", () => {
    const flying = withCar(send(fresh(), "p1", drive("p1", true)), "p1", {
      y: 40,
      grounded: false,
      vx: 5,
    });
    const next = run(flying, 5);
    expect(next.cars.p1.vx).toBeCloseTo(5, 6);
    expect(next.cars.p1.y).toBeLessThan(40);
  });
});

describe("98 Car Clash jumping and flipping", () => {
  it("rises to about 17 units and lands again", () => {
    const up = send(fresh(), "p1", jump("p1"));
    expect(up.cars.p1.vy).toBe(JUMP_SPEED);
    expect(up.cars.p1.lock).toBe(JUMP_LOCK_TICKS);
    let state = up;
    let peak = 0;
    for (let i = 0; i < 90; i += 1) {
      state = wait(state, 1);
      peak = Math.max(peak, state.cars.p1.y);
    }
    expect(peak - REST_HEIGHT).toBeGreaterThan(15);
    expect(peak - REST_HEIGHT).toBeLessThan(18.5);
    expect(state.cars.p1.grounded).toBe(true);
    expect(state.cars.p1.y).toBeCloseTo(REST_HEIGHT, 0);
  });

  it("turns a front flip for 0.45 s, toward the rival for either seat", () => {
    let one = send(fresh(), "p1", jump("p1"));
    one = wait(one, JUMP_LOCK_TICKS + 1);
    one = send(one, "p1", jump("p1"));
    expect(one.cars.p1.flip).toBe(FLIP_TICKS);
    const turned = wait(one, FLIP_TICKS);
    expect(turned.cars.p1.a).toBeLessThan(-1.2);
    expect(turned.cars.p1.a).toBeGreaterThan(-1.9);
    let two = send(fresh(), "p2", jump("p2"));
    two = wait(two, JUMP_LOCK_TICKS + 1);
    two = send(two, "p2", jump("p2"));
    expect(wait(two, FLIP_TICKS).cars.p2.a).toBeGreaterThan(1.2);
  });

  it("lets a spin die away in the air once the flip is over", () => {
    const spinning = withCar(fresh(), "p1", { y: 50, grounded: false, canFlip: false, w: 4 });
    const later = run(spinning, 30);
    expect(Math.abs(later.cars.p1.w)).toBeLessThan(0.5);
  });
});

describe("98 Car Clash head hits", () => {
  const dropOnto = (speed: number, y = 22): ReturnType<typeof run> => {
    const above = withCar(fresh(), "p1", {
      x: 110,
      y,
      vy: speed,
      grounded: false,
      canFlip: false,
    });
    return run(above, 20);
  };

  it("scores for a body that lands on the rival's head at speed", () => {
    expect(dropOnto(-40).scored).toEqual(["p1"]);
  });

  it("is only a bump at under 20 units a second", () => {
    expect(dropOnto(-6, 17).scored).toEqual([]);
  });

  it("scores for the other seat when a car lands on its head, once per 1.5 s", () => {
    const flipped = withCar(fresh(), "p1", { y: 9.4, a: Math.PI, grounded: false, vy: -2 });
    const first = stepWorld(flipped.cars, flipped.plank);
    expect(first.scored).toEqual(["p2"]);
    expect(first.events).toContain("hit");
    expect(first.cars.p1.headCool).toBe(HEAD_COOLDOWN_TICKS);
    const second = stepWorld(first.cars, first.plank);
    expect(second.scored).toEqual([]);
    expect(second.cars.p1.headCool).toBe(HEAD_COOLDOWN_TICKS - 1);
  });

  it("scores for both seats on a double hit", () => {
    const both = withCar(withCar(fresh(), "p1", { y: 9.4, a: Math.PI, grounded: false }), "p2", {
      y: 9.4,
      a: Math.PI,
      grounded: false,
    });
    expect([...stepWorld(both.cars, both.plank).scored].sort()).toEqual(["p1", "p2"]);
  });

  it("does not score for an upright head against a wall or the plank's end", () => {
    const wall = withCar(fresh(), "p1", { x: 3.5, vx: -20, grounded: true });
    expect(run(wall, 20).scored).toEqual([]);
    const plank = withCar(send(fresh(), "p1", drive("p1", true)), "p1", { x: 36 });
    expect(run(plank, 40).scored).toEqual([]);
  });

  it("bumps two heads together without a point", () => {
    const heads = withCar(withCar(fresh(), "p1", { x: 100, y: 5.5 }), "p2", { x: 104, y: 5.5 });
    const result = run(heads, 5);
    expect(result.scored).toEqual([]);
  });
});

describe("98 Car Clash plank", () => {
  const onPlank = (): CarState =>
    withCar(fresh(), "p1", {
      x: 88,
      y: 19.5,
      grounded: false,
      canFlip: false,
    } as Partial<Car>);

  it("tips toward a car standing on one end and settles level when empty", () => {
    const loaded = run(onPlank(), 90);
    expect(loaded.plank.angle).toBeLessThan(-0.05);
    expect(loaded.cars.p1.y).toBeGreaterThan(14);
    const left = run(withCar(fresh(), "p1", { x: 52, y: 19.5, grounded: false }), 90);
    expect(left.plank.angle).toBeGreaterThan(0.05);
    const gone = run(
      {
        ...fresh(),
        plank: loaded.plank,
        cars: { ...fresh().cars, p1: { ...fresh().cars.p1, x: 20 } },
      },
      240,
    );
    expect(Math.abs(gone.plank.angle)).toBeLessThan(0.01);
  });

  it("never rocks past 25 degrees", () => {
    const hard = run(
      {
        ...fresh(),
        plank: { angle: -0.6, spin: -3 },
      },
      20,
    );
    expect(Math.abs(hard.plank.angle)).toBeLessThanOrEqual((25 * Math.PI) / 180 + 1e-9);
  });
});
