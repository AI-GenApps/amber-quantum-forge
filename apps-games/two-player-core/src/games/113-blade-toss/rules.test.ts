import { describe, expect, it } from "vitest";
import {
  GUARD_REACH,
  HAND_MAX,
  HAND_MIN,
  HAND_SPEED,
  THROW_CAP,
  THROW_MIN_SWIPE,
  TIME_LIMIT,
} from "./constants";
import { fresh, SWIPE_UP, send, wait } from "./fixtures";
import { core } from "./index";
import { handY, leader, outcome, throwDirection, throwSpeed } from "./rules";
import type { BladeAction, BladeState } from "./types";

const legal = (s: BladeState, seat: "p1" | "p2", action: unknown): boolean =>
  core.isLegal(s, seat, action as BladeAction);

describe("113 Blade Toss setup", () => {
  it("starts with both blades in hand, hands in the middle and no points", () => {
    const state = fresh();
    expect(state.blades.p1.mode).toBe("hand");
    expect(state.blades.p2.mode).toBe("hand");
    expect(state.hands.p1.x).toBe(50);
    expect(state.points).toEqual({ p1: 0, p2: 0 });
    expect(state.winner).toBeNull();
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
  });

  it("is one real-time round of 5 points", () => {
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(core.id).toBe("113-blade-toss");
  });

  it("puts each hand 14 units in from its own end", () => {
    expect(handY("p1")).toBe(176);
    expect(handY("p2")).toBe(14);
  });
});

describe("113 Blade Toss moving the hand", () => {
  it("moves the want to a place along the hand line, in the seat's own frame", () => {
    const one = send(fresh(), "p1", { type: "move", x: 0 });
    expect(one.hands.p1.want).toBe(HAND_MIN);
    const two = send(fresh(), "p2", { type: "move", x: 0 });
    expect(two.hands.p2.want).toBe(100 - HAND_MIN);
    expect(send(fresh(), "p1", { type: "move", x: 1 }).hands.p1.want).toBe(HAND_MAX);
  });

  it("clamps a finger outside the line", () => {
    expect(send(fresh(), "p1", { type: "move", x: 9 }).hands.p1.want).toBe(HAND_MAX);
    expect(send(fresh(), "p1", { type: "move", x: -9 }).hands.p1.want).toBe(HAND_MIN);
  });

  it("follows the finger at no more than 140 units per second", () => {
    const moved = wait(send(fresh(), "p1", { type: "move", x: 1 }), 15);
    expect(moved.hands.p1.x).toBeCloseTo(50 + (HAND_SPEED / 60) * 15, 6);
    const arrived = wait(moved, 60);
    expect(arrived.hands.p1.x).toBe(HAND_MAX);
    expect(wait(send(fresh(), "p1", { type: "move", x: 0.5 }), 5).hands.p1.x).toBeCloseTo(50, 6);
  });

  it("lets both hands move at once", () => {
    let state = send(fresh(), "p1", { type: "move", x: 0 });
    state = send(state, "p2", { type: "move", x: 0 });
    state = wait(state, 10);
    expect(state.hands.p1.x).toBeLessThan(50);
    expect(state.hands.p2.x).toBeGreaterThan(50);
  });
});

describe("113 Blade Toss throwing", () => {
  it("throws a blade up the field from seat 1 and down it from seat 2", () => {
    const one = send(fresh(), "p1", SWIPE_UP);
    expect(one.blades.p1).toMatchObject({ mode: "flight", dx: 0, dy: -1, vx: 0 });
    expect(one.blades.p1.vy).toBeCloseTo(-THROW_CAP, 6);
    expect(one.blades.p1.y).toBeCloseTo(176 - GUARD_REACH, 6);
    const two = send(fresh(), "p2", SWIPE_UP);
    expect(two.blades.p2.dy).toBe(1);
    expect(two.blades.p2.vy).toBeCloseTo(THROW_CAP, 6);
    expect(two.blades.p2.y).toBeCloseTo(14 + GUARD_REACH, 6);
    expect(one.throws).toEqual({ p1: 1, p2: 0 });
    expect(one.events).toEqual([{ type: "throw", seat: "p1" }]);
  });

  it("throws from where the hand is", () => {
    const moved = wait(send(fresh(), "p1", { type: "move", x: 0 }), 60);
    expect(send(moved, "p1", SWIPE_UP).blades.p1.x).toBe(HAND_MIN);
  });

  it("turns a swipe toward the rival, up to 60 degrees off straight ahead", () => {
    const slight = throwDirection("p1", 1, -1);
    expect(Math.atan2(slight.x, -slight.y)).toBeCloseTo(Math.PI / 4, 6);
    const wide = throwDirection("p1", 5, -0.1);
    expect(Math.atan2(wide.x, -wide.y)).toBeCloseTo(Math.PI / 3, 6);
    const left = throwDirection("p1", -5, 0.5);
    expect(Math.atan2(left.x, -left.y)).toBeCloseTo(-Math.PI / 3, 6);
    const back = throwDirection("p1", 0, 1);
    expect(Math.abs(Math.atan2(back.x, -back.y))).toBeCloseTo(Math.PI / 3, 6);
    expect(throwDirection("p2", 1, -1).x).toBeLessThan(0);
  });

  it("works out the speed from the swipe, capped at 150", () => {
    expect(throwSpeed(300)).toBe(THROW_CAP);
    expect(throwSpeed(1)).toBeCloseTo(60.35, 6);
    expect(throwSpeed(99999)).toBe(THROW_CAP);
  });

  it("takes a throw only when the blade is in hand", () => {
    const thrown = send(fresh(), "p1", SWIPE_UP);
    expect(legal(thrown, "p1", SWIPE_UP)).toBe(false);
    expect(legal(thrown, "p2", SWIPE_UP)).toBe(true);
  });

  it("refuses a lift under 300 points per second, which only places the hand", () => {
    expect(legal(fresh(), "p1", { ...SWIPE_UP, speed: THROW_MIN_SWIPE - 1 })).toBe(false);
    expect(legal(fresh(), "p1", { ...SWIPE_UP, speed: THROW_MIN_SWIPE })).toBe(true);
  });

  it("refuses bad numbers, a zero swipe and the wrong seat label", () => {
    expect(legal(fresh(), "p1", { ...SWIPE_UP, dx: Number.NaN })).toBe(false);
    expect(legal(fresh(), "p1", { ...SWIPE_UP, dy: Number.POSITIVE_INFINITY })).toBe(false);
    expect(legal(fresh(), "p1", { ...SWIPE_UP, speed: "fast" })).toBe(false);
    expect(legal(fresh(), "p1", { type: "throw", dx: 0, dy: 0, speed: 900 })).toBe(false);
    expect(legal(fresh(), "p1", { ...SWIPE_UP, seat: "p2" })).toBe(false);
    expect(legal(fresh(), "p1", { ...SWIPE_UP, seat: "p1" })).toBe(true);
    expect(legal(fresh(), "p1", { type: "move", x: Number.NaN })).toBe(false);
    expect(legal(fresh(), "p1", { type: "move", x: 0.2, seat: "p2" })).toBe(false);
  });

  it("refuses unknown and missing actions", () => {
    expect(legal(fresh(), "p1", { type: "jump" })).toBe(false);
    expect(legal(fresh(), "p1", null)).toBe(false);
    expect(legal(fresh(), "p1", undefined)).toBe(false);
  });

  it("refuses everything once the round is decided", () => {
    const won = { ...fresh(), winner: "p1" as const };
    expect(legal(won, "p1", SWIPE_UP)).toBe(false);
    expect(legal(won, "p1", { type: "move", x: 0.5 })).toBe(false);
    expect(legal({ ...fresh(), draw: true }, "p2", { type: "move", x: 0.5 })).toBe(false);
    expect(core.actor(won)).toBeNull();
  });

  it("throws when an illegal action is applied", () => {
    expect(() => send(send(fresh(), "p1", SWIPE_UP), "p1", SWIPE_UP)).toThrow(/not legal/);
  });

  it("does not change the state it is given", () => {
    const state = fresh();
    const snapshot = JSON.stringify(state);
    send(state, "p1", SWIPE_UP);
    send(state, "p1", { type: "move", x: 0.3 });
    expect(JSON.stringify(state)).toBe(snapshot);
  });
});

describe("113 Blade Toss outcome", () => {
  it("names the leader, or a draw when level", () => {
    expect(leader({ ...fresh(), points: { p1: 2, p2: 1 } })).toBe("p1");
    expect(leader({ ...fresh(), points: { p1: 1, p2: 3 } })).toBe("p2");
    expect(leader(fresh())).toBe("draw");
  });

  it("reports a winner or a draw", () => {
    expect(outcome({ ...fresh(), winner: "p2" })).toEqual({ winner: "p2" });
    expect(outcome({ ...fresh(), draw: true })).toEqual({ winner: "draw" });
    expect(core.score?.({ ...fresh(), points: { p1: 3, p2: 1 } })).toEqual({ p1: 3, p2: 1 });
  });

  it("ends a stalled match after 120 s: the leader wins, level is a draw", () => {
    const stalled = { ...fresh(), tick: TIME_LIMIT - 1, points: { p1: 0, p2: 2 } };
    expect(wait(stalled, 1)).toMatchObject({ winner: "p2", draw: false });
    expect(wait({ ...stalled, points: { p1: 1, p2: 1 } }, 1)).toMatchObject({
      winner: null,
      draw: true,
    });
    expect(wait(fresh(), TIME_LIMIT - 1).winner).toBeNull();
  });

  it("does not step a finished round", () => {
    const over = { ...fresh(), winner: "p1" as const };
    expect(wait(over, 10)).toEqual(over);
  });
});
