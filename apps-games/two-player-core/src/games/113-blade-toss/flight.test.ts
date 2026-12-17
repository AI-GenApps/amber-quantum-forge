import { describe, expect, it } from "vitest";
import {
  BLADE_LENGTH,
  FLOOR_RELOAD,
  PARRY_RELOAD,
  TARGET_POINTS,
  TARGET_RELOAD,
} from "./constants";
import { fresh, send, wait } from "./fixtures";
import { guardOf, tailOf } from "./flight";
import { outcome } from "./rules";
import type { Blade, BladeState } from "./types";

const flying = (x: number, y: number, dx: number, dy: number, speed = 150): Blade => ({
  mode: "flight",
  x,
  y,
  dx,
  dy,
  vx: dx * speed,
  vy: dy * speed,
  timer: 0,
});

const withBlade = (state: BladeState, seat: "p1" | "p2", blade: Blade): BladeState => ({
  ...state,
  blades: { ...state.blades, [seat]: blade },
});

/** A blade of the same kind as the one just thrown, away from its hand, for the rival's guard to be absent. */
const away = (): Blade => ({
  mode: "dropped",
  x: 0,
  y: 0,
  dx: 0,
  dy: -1,
  vx: 0,
  vy: 0,
  timer: 9999,
});

const until = (state: BladeState, done: (s: BladeState) => boolean, max = 400): BladeState => {
  let current = state;
  for (let i = 0; i < max && !done(current); i += 1) current = wait(current, 1);
  return current;
};

describe("113 Blade Toss the guard", () => {
  it("stands 14 units in front of the hand, 24 wide, while the blade is in hand", () => {
    const guard = guardOf(fresh(), "p1");
    expect(guard).toEqual([
      { x: 38, y: 162 },
      { x: 62, y: 162 },
    ]);
    expect(guardOf(fresh(), "p2")?.[0].y).toBe(28);
  });

  it("is gone while the blade is away", () => {
    expect(guardOf(withBlade(fresh(), "p1", flying(50, 100, 0, -1)), "p1")).toBeNull();
  });

  it("moves with the hand", () => {
    const moved = wait(send(fresh(), "p1", { type: "move", x: 1 }), 12);
    expect(guardOf(moved, "p1")?.[0].x).toBeGreaterThan(38);
  });

  it("stops a blade that flies into it, drops it and returns it after 1.0 s", () => {
    const thrown = send(fresh(), "p2", { type: "throw", dx: 0, dy: -1, speed: 900 });
    const parried = until(thrown, (s) => s.blades.p2.mode === "dropped");
    expect(parried.blades.p2.mode).toBe("dropped");
    expect(parried.events).toEqual([{ type: "parry", seat: "p2" }]);
    expect(parried.blades.p2.y).toBeLessThan(165);
    expect(parried.blades.p2.vy).toBeLessThan(0);
    expect(parried.blades.p2.timer).toBe(PARRY_RELOAD);
    expect(parried.points).toEqual({ p1: 0, p2: 0 });
    const back = wait(parried, PARRY_RELOAD);
    expect(back.blades.p2.mode).toBe("hand");
    expect(wait(parried, PARRY_RELOAD - 2).blades.p2.mode).toBe("dropped");
  });

  it("lets a blade through while the guard owner's own blade is away", () => {
    const state = withBlade(
      send(fresh(), "p2", { type: "throw", dx: 0, dy: -1, speed: 900 }),
      "p1",
      away(),
    );
    const done = until(state, (s) => s.blades.p2.mode !== "flight");
    expect(done.events[0]?.type).not.toBe("parry");
  });

  it("misses a guard that has moved away", () => {
    let state = send(fresh(), "p1", { type: "move", x: 0 });
    state = wait(state, 40);
    state = send(state, "p2", { type: "throw", dx: 0, dy: -1, speed: 900 });
    const done = until(state, (s) => s.blades.p2.mode !== "flight");
    expect(done.events.some((e) => e.type === "parry")).toBe(false);
  });
});

describe("113 Blade Toss targets", () => {
  it("scores 1 for the outer ring and 2 for the bull, and sticks the blade for 0.6 s", () => {
    // seat 1 throws from x=50 up the field; aim at the rival's left target (16, 16)
    const base = withBlade(fresh(), "p2", away());
    const ring = until(
      send(base, "p1", { type: "throw", dx: -34 / 160, dy: -1, speed: 900 }),
      (s) => s.blades.p1.mode !== "flight",
    );
    expect(ring.events.some((e) => e.type === "hit")).toBe(true);
    expect(ring.points.p1).toBeGreaterThanOrEqual(1);
    expect(ring.blades.p1.mode).toBe("stuck");
    expect(ring.blades.p1.timer).toBe(TARGET_RELOAD);
    const dir = Math.hypot(34, 160);
    const bull = until(
      send(base, "p1", { type: "throw", dx: -34 / dir, dy: -160 / dir, speed: 900 }),
      (s) => s.blades.p1.mode !== "flight",
    );
    expect(bull.points.p1).toBe(2);
    expect(bull.events).toContainEqual({ type: "hit", seat: "p1", points: 2 });
  });

  it("scores a ring hit as 1", () => {
    const base = withBlade(fresh(), "p2", away());
    const dir = Math.hypot(34 - 8, 160);
    const done = until(
      send(base, "p1", { type: "throw", dx: -(34 - 8) / dir, dy: -160 / dir, speed: 900 }),
      (s) => s.blades.p1.mode !== "flight",
    );
    expect(done.points.p1).toBe(1);
  });

  it("sticks the blade at its closest point to the centre and returns it to the hand", () => {
    const base = withBlade(fresh(), "p2", away());
    const dir = Math.hypot(34, 160);
    const stuck = until(
      send(base, "p1", { type: "throw", dx: -34 / dir, dy: -160 / dir, speed: 900 }),
      (s) => s.blades.p1.mode === "stuck",
    );
    expect(stuck.blades.p1.x).toBeCloseTo(16, 0);
    expect(stuck.blades.p1.y).toBeCloseTo(16, 0);
    expect(wait(stuck, TARGET_RELOAD).blades.p1.mode).toBe("hand");
  });

  it("cannot hit its own targets: a blade flies away from them", () => {
    const state = withBlade(fresh(), "p2", away());
    const done = until(
      send(state, "p1", { type: "throw", dx: -0.3, dy: -1, speed: 900 }),
      (s) => s.blades.p1.mode !== "flight",
    );
    expect(done.points.p2).toBe(0);
  });

  it("wins the round at 5 points", () => {
    const state = { ...withBlade(fresh(), "p2", away()), points: { p1: TARGET_POINTS - 1, p2: 0 } };
    const dir = Math.hypot(34, 160);
    const done = until(
      send(state, "p1", { type: "throw", dx: -34 / dir, dy: -160 / dir, speed: 900 }),
      (s) => s.winner !== null,
    );
    expect(done.winner).toBe("p1");
    expect(outcome(done)).toEqual({ winner: "p1" });
  });

  it("is a draw when both seats reach 5 on the same step", () => {
    const state: BladeState = {
      ...fresh(),
      points: { p1: 4, p2: 4 },
      blades: {
        p1: flying(16, 28, 0, -1, 150),
        p2: flying(16, 162, 0, 1, 150),
      },
      hands: { p1: { x: 90, want: 90 }, p2: { x: 90, want: 90 } },
    };
    const done = until(state, (s) => s.winner !== null || s.draw);
    expect(done.draw).toBe(true);
    expect(done.winner).toBeNull();
  });

  it("gives the round to the seat with more points when both pass 5 at once", () => {
    const state: BladeState = {
      ...fresh(),
      points: { p1: 4, p2: 3 },
      blades: {
        p1: flying(16, 28, 0, -1, 150),
        p2: flying(16, 162, 0, 1, 150),
      },
      hands: { p1: { x: 90, want: 90 }, p2: { x: 90, want: 90 } },
    };
    const done = until(state, (s) => s.winner !== null || s.draw);
    expect(done.winner).toBe("p1");
  });
});

describe("113 Blade Toss the floor and clashes", () => {
  it("sticks a blade that leaves the field and returns it after 1.2 s", () => {
    const base = withBlade(fresh(), "p2", away());
    const done = until(
      send(base, "p1", { type: "throw", dx: 1, dy: -1, speed: 900 }),
      (s) => s.blades.p1.mode === "stuck",
    );
    expect(done.events).toContainEqual({ type: "floor", seat: "p1" });
    expect(done.blades.p1.x).toBeLessThanOrEqual(100);
    expect(done.blades.p1.timer).toBe(FLOOR_RELOAD);
    expect(wait(done, FLOOR_RELOAD).blades.p1.mode).toBe("hand");
  });

  it("holds a blade at each edge it can leave by", () => {
    const base = withBlade(fresh(), "p2", away());
    for (const [x, y, dx, dy] of [
      [50, 100, -1, 0],
      [50, 100, 1, 0],
      [50, 5, 0, -1],
      [50, 185, 0, 1],
    ] as const) {
      const done = until(
        withBlade(base, "p1", flying(x, y, dx, dy)),
        (s) => s.blades.p1.mode === "stuck",
      );
      expect(done.blades.p1.x).toBeGreaterThanOrEqual(0);
      expect(done.blades.p1.x).toBeLessThanOrEqual(100);
      expect(done.blades.p1.y).toBeGreaterThanOrEqual(0);
      expect(done.blades.p1.y).toBeLessThanOrEqual(190);
    }
  });

  it("drops both blades when two in flight cross, and scores nothing", () => {
    const state: BladeState = {
      ...fresh(),
      blades: {
        p1: flying(50, 120, 0, -1),
        p2: flying(50, 70, 0, 1),
      },
    };
    const done = until(state, (s) => s.blades.p1.mode !== "flight");
    expect(done.blades.p1).toMatchObject({ mode: "dropped", timer: FLOOR_RELOAD });
    expect(done.blades.p2).toMatchObject({ mode: "dropped", timer: FLOOR_RELOAD });
    expect(done.events.filter((e) => e.type === "clash")).toHaveLength(2);
    expect(done.points).toEqual({ p1: 0, p2: 0 });
  });

  it("lets two blades pass when their lines are far apart", () => {
    const state: BladeState = {
      ...withBlade(fresh(), "p1", flying(20, 120, 0, -1)),
      blades: {
        p1: flying(20, 120, 0, -1),
        p2: flying(80, 70, 0, 1),
      },
    };
    const done = until(
      state,
      (s) => s.blades.p1.mode !== "flight" || s.blades.p2.mode !== "flight",
      30,
    );
    expect(done.events.some((e) => e.type === "clash")).toBe(false);
  });

  it("lets a dropped blade drift to a stop inside the field and come back", () => {
    const state: BladeState = {
      ...fresh(),
      blades: { ...fresh().blades, p1: { ...away(), x: 98, y: 1, vx: 400, vy: -400, timer: 30 } },
    };
    const next = wait(state, 5);
    expect(next.blades.p1.x).toBeLessThanOrEqual(100);
    expect(next.blades.p1.y).toBeGreaterThanOrEqual(0);
    expect(wait(state, 30).blades.p1.mode).toBe("hand");
  });
});

describe("113 Blade Toss the blade's shape", () => {
  it("has its tail 12 units behind the tip", () => {
    const blade = flying(50, 100, 0, -1);
    expect(tailOf(blade)).toEqual({ x: 50, y: 100 + BLADE_LENGTH });
  });
});
