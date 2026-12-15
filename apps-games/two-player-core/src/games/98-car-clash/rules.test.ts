import { describe, expect, it } from "vitest";
import { createMatchRunner } from "../../match/runner";
import {
  FLIP_TICKS,
  FREEZE_TICKS,
  GUARD_TICKS,
  JUMP_LOCK_TICKS,
  JUMP_SPEED,
  REST_HEIGHT,
  START_X,
  TARGET_HITS,
} from "./constants";
import { carClashMeta, carClashCore as core } from "./index";
import { drive, fresh, jump, makeRng, send, wait, withCar } from "./testkit";
import type { CarState } from "./types";

/** A state where seat 1's car lies on its head: seat 2 scores at the next step. */
const lyingOnHead = (patch: Partial<CarState> = {}): CarState => ({
  ...withCar(fresh(), "p1", { y: 9.4, a: Math.PI, grounded: false }),
  ...patch,
});

describe("98 Car Clash metadata and start", () => {
  it("describes itself for the catalog", () => {
    expect(core.id).toBe("98-car-clash");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(carClashMeta).toMatchObject({
      id: 98,
      slug: "car-clash",
      name: "Car Clash",
      arch: "RP",
      minTouchPoints: 4,
      hasBot: true,
    });
    expect(core.bot).toBeDefined();
  });

  it("starts both cars on the floor, facing each other, with no points", () => {
    const state = fresh();
    expect(state.cars.p1).toMatchObject({
      x: START_X.p1,
      y: REST_HEIGHT,
      facing: 1,
      driving: false,
    });
    expect(state.cars.p2).toMatchObject({ x: START_X.p2, y: REST_HEIGHT, facing: -1 });
    expect(state.hits).toEqual({ p1: 0, p2: 0 });
    expect(state.winner).toBeNull();
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
    expect(fresh(3)).toEqual(fresh(9));
  });
});

describe("98 Car Clash inputs", () => {
  it("refuses a rival's seat, unknown types and inputs after the match", () => {
    const state = fresh();
    expect(core.isLegal(state, "p1", drive("p1", true))).toBe(true);
    expect(core.isLegal(state, "p1", jump("p1"))).toBe(true);
    expect(core.isLegal(state, "p1", drive("p2", true))).toBe(false);
    expect(core.isLegal(state, "p2", jump("p1"))).toBe(false);
    expect(core.isLegal(state, "p1", { type: "drive", seat: "p1", on: 1 } as never)).toBe(false);
    expect(core.isLegal(state, "p1", { type: "brake", seat: "p1" } as never)).toBe(false);
    expect(core.isLegal(state, "p3" as never, jump("p3" as never))).toBe(false);
    const over: CarState = { ...state, winner: "p1" };
    expect(core.isLegal(over, "p1", jump("p1"))).toBe(false);
    expect(() => send(over, "p1", jump("p1"))).toThrow(/98-car-clash/);
  });

  it("holds and releases the drive button without changing the state it was given", () => {
    const state = fresh();
    const frozen = JSON.stringify(state);
    const held = send(state, "p1", drive("p1", true));
    expect(JSON.stringify(state)).toBe(frozen);
    expect(held.cars.p1.driving).toBe(true);
    expect(send(held, "p1", drive("p1", true))).toBe(held);
    expect(send(held, "p1", drive("p1", false)).cars.p1.driving).toBe(false);
  });

  it("jumps on the ground, ignores a second tap for 0.15 s, then flips once in the air", () => {
    const up = send(fresh(), "p1", jump("p1"));
    expect(up.cars.p1.vy).toBe(JUMP_SPEED);
    expect(up.cars.p1.grounded).toBe(false);
    expect(up.events).toContain("jump");
    expect(send(up, "p1", jump("p1"))).toBe(up);
    const later = wait(up, JUMP_LOCK_TICKS + 1);
    const flipped = send(later, "p1", jump("p1"));
    expect(flipped.cars.p1.flip).toBe(FLIP_TICKS);
    expect(flipped.cars.p1.canFlip).toBe(false);
    expect(flipped.events).toContain("flip");
    expect(send(flipped, "p1", jump("p1"))).toBe(flipped);
  });

  it("can flip once after driving off the plank without a jump", () => {
    const falling = withCar(fresh(), "p1", { y: 30, grounded: false, canFlip: true, lock: 0 });
    expect(send(falling, "p1", jump("p1")).cars.p1.flip).toBe(FLIP_TICKS);
    const spent = withCar(fresh(), "p1", { y: 30, grounded: false, canFlip: false });
    expect(send(spent, "p1", jump("p1"))).toBe(spent);
  });

  it("ignores jump taps during the freeze after a point", () => {
    const frozen: CarState = { ...fresh(), freeze: 10 };
    expect(send(frozen, "p1", jump("p1"))).toBe(frozen);
  });
});

describe("98 Car Clash points", () => {
  it("scores for the rival when a car lands on its head, freezes, then resets both cars", () => {
    let state = wait(lyingOnHead(), 1);
    expect(state.hits).toEqual({ p1: 0, p2: 1 });
    expect(state.freeze).toBe(FREEZE_TICKS);
    expect(state.events).toContain("hit");
    expect(state.events).toContain("freeze");
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 1 });
    const parked = wait(state, FREEZE_TICKS - 2);
    expect(parked.cars).toEqual(state.cars);
    expect(parked.freeze).toBe(2);
    state = wait(parked, 2);
    expect(state.freeze).toBe(0);
    expect(state.events).toEqual(["reset"]);
    expect(state.cars.p1).toMatchObject({
      x: START_X.p1,
      y: REST_HEIGHT,
      a: 0,
      vx: 0,
      headCool: 0,
    });
    expect(state.hits).toEqual({ p1: 0, p2: 1 });
    expect(state.plank).toEqual({ angle: 0, spin: 0 });
  });

  it("keeps the drive button held through a reset", () => {
    let state = send(lyingOnHead(), "p1", drive("p1", true));
    state = wait(state, 1 + FREEZE_TICKS);
    expect(state.cars.p1.driving).toBe(true);
  });

  it("wins at five head hits, then stops", () => {
    const state = lyingOnHead({ hits: { p1: 1, p2: TARGET_HITS - 1 } });
    const won = wait(state, 1);
    expect(won.winner).toBe("p2");
    expect(core.outcome(won)).toEqual({ winner: "p2" });
    expect(core.actor(won)).toBeNull();
    const later = wait(won, 4);
    expect(later.hits).toEqual(won.hits);
    expect(later.events).toEqual([]);
  });

  it("plays on when both seats reach five together", () => {
    const both = {
      ...withCar(withCar(fresh(), "p1", { y: 9.4, a: Math.PI, grounded: false }), "p2", {
        y: 9.4,
        a: Math.PI,
        grounded: false,
      }),
      hits: { p1: TARGET_HITS - 1, p2: TARGET_HITS - 1 },
    };
    const level = wait(both, 1);
    expect(level.hits).toEqual({ p1: TARGET_HITS, p2: TARGET_HITS });
    expect(level.winner).toBeNull();
    expect(core.outcome(level)).toBeNull();
  });

  it("ends a stalled match at the guard: the leader wins, equal points draw", () => {
    const stalled = (hits: { p1: number; p2: number }): CarState => ({
      ...fresh(),
      tick: GUARD_TICKS - 1,
      hits,
    });
    expect(core.outcome(wait(stalled({ p1: 2, p2: 1 }), 1))).toEqual({ winner: "p1" });
    expect(core.outcome(wait(stalled({ p1: 0, p2: 3 }), 1))).toEqual({ winner: "p2" });
    expect(core.outcome(wait(stalled({ p1: 2, p2: 2 }), 1))).toEqual({ winner: "draw" });
    expect(core.outcome(wait({ ...stalled({ p1: 0, p2: 0 }), tick: 5 }, 1))).toBeNull();
  });
});

describe("98 Car Clash views", () => {
  it("gives each seat the arena in its own frame, own car on the left facing right", () => {
    const state: CarState = {
      ...withCar(fresh(), "p2", { x: 100, vx: -10, a: 0.2 }),
      hits: { p1: 2, p2: 1 },
      plank: { angle: 0.1, spin: 0 },
    };
    const one = core.view(state, "p1");
    const two = core.view(state, "p2");
    expect(one.own.x).toBe(START_X.p1);
    expect(one.rival.x).toBe(100);
    expect(two.own.x).toBe(40);
    expect(two.own.facing).toBe(1);
    expect(two.own.vx).toBe(10);
    expect(two.own.a).toBeCloseTo(-0.2, 9);
    expect(two.rival.x).toBe(110);
    expect(two.plank.angle).toBeCloseTo(-0.1, 9);
    expect(one.hits).toEqual({ own: 2, rival: 1 });
    expect(two.hits).toEqual({ own: 1, rival: 2 });
    expect(one.frozen).toBe(false);
    expect(one.ended).toBe(false);
    expect(two.you).toBe("p2");
    expect(one.own.head.y).toBeCloseTo(REST_HEIGHT + 6.5, 9);
  });
});

describe("98 Car Clash inside a match", () => {
  it("runs through the match runner to a decided match", () => {
    const runner = createMatchRunner({ core, seed: 3, mode: "friend", makeRng });
    runner.begin();
    for (let i = 0; i < 300; i += 1) runner.tick();
    expect(runner.state().match.phase).toBe("playing");
    expect(runner.submit("p1", drive("p1", true))).toBe(true);
    expect(runner.submit("p1", drive("p2", true))).toBe(false);
    for (let i = 0; i < GUARD_TICKS + 1000; i += 1) {
      if (runner.state().match.phase === "match-end") break;
      runner.tick();
    }
    expect(runner.state().match.phase).toBe("match-end");
  });
});
