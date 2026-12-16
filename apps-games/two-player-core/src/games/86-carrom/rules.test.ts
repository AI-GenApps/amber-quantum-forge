import { describe, expect, it } from "vitest";
import { AIM_TICKS, LAUNCH_SPEED, PULL_MAX, SLIDE_TICKS } from "./constants";
import { downed, idsOf, only, run, send, startState } from "./fixtures";
import { core } from "./index";
import { launchFromPull, outcome, scoreOf } from "./rules";
import type { CarromAction, CarromState } from "./types";

const aimed = (seed = 1, seat: "p1" | "p2" = "p1", dx = 0, dy = 30): CarromState =>
  send(startState(seed, seat), seat, { type: "aim", dx, dy });

describe("86 Carrom setup", () => {
  it("starts a turn with the striker on the baseline and nothing held", () => {
    const one = startState(1, "p1");
    expect(one).toMatchObject({ turn: "p1", stage: "slide", held: null, winner: null });
    expect(one.striker).toMatchObject({ x: 50, y: 84 });
    const two = startState(1, "p2");
    expect(two.turn).toBe("p2");
    expect(two.striker).toMatchObject({ x: 50, y: 16 });
    expect(one.queen).toEqual({ status: "board", by: null });
  });

  it("names the seat to move: nobody while the pieces roll or the round is over", () => {
    const state = startState();
    expect(core.actor(state)).toBe("p1");
    expect(core.actor({ ...state, stage: "aim" })).toBe("p1");
    expect(core.actor({ ...state, stage: "roll" })).toBeNull();
    expect(core.actor({ ...state, stage: "beat" })).toBeNull();
    expect(core.actor({ ...state, stage: "over" })).toBeNull();
  });

  it("is one scoring match and a real-time core", () => {
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(core.id).toBe("86-carrom");
  });
});

describe("86 Carrom legal and illegal input", () => {
  const state = startState();
  const legal = (s: CarromState, seat: "p1" | "p2", action: unknown): boolean =>
    core.isLegal(s, seat, action as CarromAction);

  it("accepts a slide or an aim while it is the seat's slide stage", () => {
    expect(legal(state, "p1", { type: "slide", x: 0.3 })).toBe(true);
    expect(legal(state, "p1", { type: "aim", dx: 1, dy: 20 })).toBe(true);
  });

  it("refuses release and cancel before there is a pull", () => {
    expect(legal(state, "p1", { type: "release" })).toBe(false);
    expect(legal(state, "p1", { type: "cancel" })).toBe(false);
  });

  it("refuses the other seat", () => {
    expect(legal(state, "p2", { type: "slide", x: 0.3 })).toBe(false);
    expect(legal(state, "p2", { type: "aim", dx: 0, dy: 20 })).toBe(false);
  });

  it("refuses a slide once the pull has started", () => {
    expect(legal(aimed(), "p1", { type: "slide", x: 0.3 })).toBe(false);
    expect(legal(aimed(), "p1", { type: "release" })).toBe(true);
    expect(legal(aimed(), "p1", { type: "cancel" })).toBe(true);
    expect(legal(aimed(), "p1", { type: "aim", dx: 3, dy: 3 })).toBe(true);
  });

  it("refuses everything while the pieces roll, the beat shows or the round is over", () => {
    for (const stage of ["roll", "beat", "over"] as const) {
      expect(legal({ ...state, stage }, "p1", { type: "slide", x: 0.3 })).toBe(false);
      expect(legal({ ...aimed(), stage }, "p1", { type: "release" })).toBe(false);
    }
  });

  it("refuses numbers that are not numbers, and unknown or missing actions", () => {
    expect(legal(state, "p1", { type: "slide", x: Number.NaN })).toBe(false);
    expect(legal(state, "p1", { type: "slide", x: "0.5" })).toBe(false);
    expect(legal(state, "p1", { type: "aim", dx: Number.POSITIVE_INFINITY, dy: 1 })).toBe(false);
    expect(legal(state, "p1", { type: "aim", dx: 1 })).toBe(false);
    expect(legal(state, "p1", { type: "fling" })).toBe(false);
    expect(legal(state, "p1", null)).toBe(false);
    expect(legal(state, "p1", undefined)).toBe(false);
  });

  it("throws when an illegal action is applied", () => {
    expect(() => send(state, "p2", { type: "slide", x: 0.3 })).toThrow(/not legal/);
    expect(() => send(state, "p1", { type: "release" })).toThrow(/not legal/);
  });

  it("lists the legal actions of the seat to move", () => {
    const types = (s: CarromState, seat: "p1" | "p2") =>
      (core.legalActions?.(s, seat) ?? []).map((a) => a.type);
    expect(types(state, "p1")).toEqual(["slide", "aim", "aim"]);
    expect(types(aimed(), "p1")).toEqual(["aim", "aim", "release", "cancel"]);
    expect(types(state, "p2")).toEqual([]);
  });
});

describe("86 Carrom sliding the striker", () => {
  it("places the striker along its baseline from 0 to 1", () => {
    const next = send(startState(), "p1", { type: "slide", x: 0.25 });
    expect(next.striker?.x).toBeCloseTo(22 + 56 * 0.25, 6);
    expect(send(startState(), "p1", { type: "slide", x: 0 }).striker?.x).toBe(22);
  });

  it("clamps a slide outside the baseline", () => {
    expect(send(startState(), "p1", { type: "slide", x: 4 }).striker?.x).toBe(78);
    expect(send(startState(), "p1", { type: "slide", x: -4 }).striker?.x).toBe(22);
  });

  it("reads seat 2's slide in its own frame, so 0 is its left", () => {
    const next = send(startState(1, "p2"), "p2", { type: "slide", x: 0.25 });
    expect(next.striker?.x).toBeCloseTo(78 - 56 * 0.25, 6);
    expect(next.striker?.y).toBe(16);
  });

  it("nudges the striker off a puck on the baseline", () => {
    const base = only(startState(), { 1: { x: 40, y: 84 } });
    const next = send(base, "p1", { type: "slide", x: (40 - 22) / 56 });
    expect(Math.abs((next.striker?.x ?? 0) - 40)).toBeGreaterThanOrEqual(6.4);
  });

  it("changes nothing else and does not change the old state", () => {
    const before = startState();
    const snapshot = JSON.stringify(before);
    send(before, "p1", { type: "slide", x: 0.8 });
    expect(JSON.stringify(before)).toBe(snapshot);
  });

  it("does nothing when there is no striker", () => {
    const state = { ...startState(), striker: null };
    expect(core.apply(state, "p1", { type: "slide", x: 0.2 }, { rng: undefined as never })).toBe(
      state,
    );
  });
});

describe("86 Carrom the pull and the launch", () => {
  it("moves to the aim stage on the first pull and keeps the pull in the world frame", () => {
    const one = aimed(1, "p1", 3, 20);
    expect(one.stage).toBe("aim");
    expect(one.held).toEqual({ x: 3, y: 20 });
    const two = aimed(1, "p2", 3, 20);
    expect(two.held).toEqual({ x: -3, y: -20 });
  });

  it("updates the pull while aiming and drops it on cancel", () => {
    const moved = send(aimed(), "p1", { type: "aim", dx: 5, dy: 25 });
    expect(moved.held).toEqual({ x: 5, y: 25 });
    expect(send(moved, "p1", { type: "cancel" }).held).toBeNull();
    expect(send(moved, "p1", { type: "cancel" }).stage).toBe("aim");
  });

  it("launches opposite to the pull, at 210 times the power", () => {
    const state = send(aimed(1, "p1", 0, 20), "p1", { type: "release" });
    expect(state.stage).toBe("roll");
    expect(state.held).toBeNull();
    expect(state.striker?.vx).toBeCloseTo(0, 6);
    expect(state.striker?.vy).toBeCloseTo(-LAUNCH_SPEED * (20 / PULL_MAX), 6);
  });

  it("launches seat 2 toward seat 1's side", () => {
    const state = send(aimed(1, "p2", 0, 20), "p2", { type: "release" });
    expect(state.striker?.vy).toBeGreaterThan(0);
  });

  it("caps the power at a full pull", () => {
    const state = send(aimed(1, "p1", 0, 400), "p1", { type: "release" });
    expect(Math.hypot(state.striker?.vx ?? 0, state.striker?.vy ?? 0)).toBeCloseTo(LAUNCH_SPEED, 6);
  });

  it("cancels a pull under 8 points when it is let go", () => {
    const state = send(aimed(1, "p1", 0, 7), "p1", { type: "release" });
    expect(state.stage).toBe("aim");
    expect(state.held).toBeNull();
  });

  it("works out a launch from a pull", () => {
    expect(launchFromPull(0, 5)).toBeNull();
    expect(launchFromPull(0, 0)).toBeNull();
    const launch = launchFromPull(30, -40);
    expect(launch?.power).toBeCloseTo(1, 6);
    expect(launch?.vx).toBeCloseTo(-126, 6);
    expect(launch?.vy).toBeCloseTo(168, 6);
  });
});

describe("86 Carrom timers", () => {
  it("moves from the slide stage to the aim stage after 8 s", () => {
    const state = run(startState(), SLIDE_TICKS);
    expect(state.stage).toBe("aim");
    expect(state.stageTick).toBe(SLIDE_TICKS);
    expect(run(startState(), SLIDE_TICKS - 1).stage).toBe("slide");
  });

  it("gives the aim stage 10 s from the first pull", () => {
    const pulled = run(aimed(), AIM_TICKS - 1);
    expect(pulled.stage).toBe("aim");
  });

  it("launches a pull that is still held when the aim time is up", () => {
    const state = run(aimed(1, "p1", 0, 30), AIM_TICKS);
    expect(state.stage).toBe("roll");
    expect(state.striker?.vy).toBeLessThan(0);
  });

  it("passes the turn with a foul when the aim time runs out with no pull", () => {
    const waited = run(startState(), SLIDE_TICKS + AIM_TICKS);
    expect(waited.stage).toBe("beat");
    expect(waited.last).toMatchObject({ seat: "p1", skipped: true, foul: true, keeps: false });
    expect(waited.strikes.p1).toBe(1);
    const next = run(waited, 30);
    expect(next).toMatchObject({ turn: "p2", stage: "slide" });
  });

  it("also fouls a cancelled pull that is not renewed", () => {
    const cancelled = send(aimed(), "p1", { type: "cancel" });
    const waited = run(cancelled, AIM_TICKS);
    expect(waited.last?.skipped).toBe(true);
  });

  it("does not move a finished round", () => {
    const over = { ...startState(), stage: "over" as const };
    expect(run(over, 100)).toEqual(over);
  });
});

describe("86 Carrom outcome and score", () => {
  it("has no outcome while the round runs", () => {
    expect(core.outcome(startState())).toBeNull();
  });

  it("reports a winner or a draw", () => {
    expect(outcome({ ...startState(), winner: "p2" })).toEqual({ winner: "p2" });
    expect(outcome({ ...startState(), draw: true })).toEqual({ winner: "draw" });
  });

  it("scores each seat by pucks down", () => {
    const one = idsOf(startState(), "p1");
    const two = idsOf(startState(), "p2");
    const state = downed(startState(), [...one.slice(0, 3), ...two.slice(0, 5)]);
    expect(scoreOf(state)).toEqual({ p1: 3, p2: 5 });
    expect(core.score?.(state)).toEqual({ p1: 3, p2: 5 });
  });
});
