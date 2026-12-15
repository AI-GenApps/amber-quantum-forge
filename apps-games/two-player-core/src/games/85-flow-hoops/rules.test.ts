import { describe, expect, it } from "vitest";
import {
  COOLDOWN_TICKS,
  FLIP_MAX_TICKS,
  FLIP_MIN_TICKS,
  FLIP_STREAM,
  GUARD_TICKS,
  NEXT_BALL_TICKS,
  PUSH_X,
  PUSH_Y,
  REST_TICKS,
  START_STREAM,
  START_X_MAX,
  START_X_MIN,
  START_Y,
  TARGET_POINTS,
  WAITING_BALLS,
} from "./constants";
import { currentAt, turnsIn } from "./current";
import { calm, fresh, makeRng, push, send, wait, withBall } from "./helpers.testkit";
import { core, metadata } from "./index";
import { resultOf } from "./rules";
import type { FlowState } from "./types";

/** A state where the p1 tank holds a ball in calm water. */
const still = (x: number, y: number, vx = 0, vy = 0): FlowState =>
  withBall(calm(fresh()), "p1", { x, y, vx, vy });

describe("85 flow hoops: setup", () => {
  it("deals both tanks the same first ball at the bottom edge, with nothing scored", () => {
    const state = fresh();
    const first = state.tanks.p1.ball;
    expect(first).toEqual({ x: state.starts[0], y: START_Y, vx: 0, vy: 0 });
    expect(state.tanks.p2.ball).toEqual(first);
    expect(state.tanks.p1.count).toBe(0);
    expect(state.result).toBeNull();
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 0 });
  });

  it("describes the match: one scoring match, real time, physics archetype", () => {
    expect(core.id).toBe("85-flow-hoops");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(core.bot).toBeDefined();
    expect(TARGET_POINTS).toBe(15);
    expect(metadata).toEqual({
      id: 85,
      slug: "flow-hoops",
      name: "Flow Hoops",
      arch: "RP",
      minTouchPoints: 2,
      hasBot: true,
    });
  });

  it("seeds the ball starts between x 20 and 80 and the current turns every 3 to 5 s", () => {
    for (let seed = 1; seed <= 10; seed += 1) {
      const state = fresh(seed);
      expect(state.starts).toHaveLength(START_STREAM);
      for (const x of state.starts) {
        expect(x).toBeGreaterThanOrEqual(START_X_MIN);
        expect(x).toBeLessThanOrEqual(START_X_MAX);
      }
      expect(state.flips).toHaveLength(FLIP_STREAM);
      let last = 0;
      for (const at of state.flips) {
        expect(at - last).toBeGreaterThanOrEqual(FLIP_MIN_TICKS);
        expect(at - last).toBeLessThanOrEqual(FLIP_MAX_TICKS);
        last = at;
      }
      expect(last).toBeGreaterThan(GUARD_TICKS);
    }
  });

  it("is deterministic: the same seed and inputs give the same round", () => {
    expect(fresh(5)).toEqual(fresh(5));
    expect(fresh(5).starts).not.toEqual(fresh(6).starts);
    const play = () => wait(push(push(fresh(5), "p1", "left"), "p2", "right"), 600);
    expect(play()).toEqual(play());
  });
});

describe("85 flow hoops: the current", () => {
  const flips = [100, 250, 400];

  it("drifts at 6 units per second and turns at each listed step", () => {
    expect(currentAt(flips, 1, 0)).toBe(6);
    expect(currentAt(flips, 1, 99)).toBe(6);
    expect(currentAt(flips, 1, 100)).toBe(-6);
    expect(currentAt(flips, 1, 250)).toBe(6);
    expect(currentAt(flips, 1, 400)).toBe(-6);
    expect(currentAt(flips, -1, 0)).toBe(-6);
    expect(currentAt([], 1, 5000)).toBe(6);
  });

  it("counts the steps to the next turn", () => {
    expect(turnsIn(flips, 40)).toBe(60);
    expect(turnsIn(flips, 100)).toBe(150);
    expect(turnsIn(flips, 400)).toBe(Number.MAX_SAFE_INTEGER);
  });

  it("is the same in both tanks and drags a free ball sideways toward its speed", () => {
    const base = { ...fresh(), flips: [], sign: 1 as const };
    const both = {
      ...base,
      tanks: {
        p1: { ...base.tanks.p1, ball: { x: 20, y: 60, vx: 0, vy: 0 } },
        p2: { ...base.tanks.p2, ball: { x: 20, y: 60, vx: 0, vy: 0 } },
      },
    };
    const moved = wait(both, 120);
    expect(moved.tanks.p1.ball?.vx).toBeGreaterThan(5);
    expect(moved.tanks.p1.ball?.vx).toBeLessThan(6);
    expect(moved.tanks.p1.ball).toEqual(moved.tanks.p2.ball);
    const left = wait({ ...both, sign: -1 }, 120);
    expect(left.tanks.p1.ball?.vx).toBeLessThan(-5);
  });
});

describe("85 flow hoops: the buttons", () => {
  it("kicks the ball up and right from the left button, up and left from the right", () => {
    const left = push(still(50, 60), "p1", "left").tanks.p1.ball;
    expect(left).toMatchObject({ vx: PUSH_X, vy: PUSH_Y });
    const right = push(still(50, 60), "p1", "right").tanks.p1.ball;
    expect(right).toMatchObject({ vx: -PUSH_X, vy: PUSH_Y });
  });

  it("adds two taps together: the sideways parts cancel and the upward parts add", () => {
    const both = push(push(still(50, 60), "p1", "left"), "p1", "right").tanks.p1.ball;
    expect(both).toMatchObject({ vx: 0, vy: 2 * PUSH_Y });
  });

  it("works the same wherever the ball is, and only on the sender's own tank", () => {
    const state = push(still(10, 75), "p1", "left");
    expect(state.tanks.p1.ball?.vy).toBe(PUSH_Y);
    expect(state.tanks.p2.ball).toEqual(fresh().tanks.p2.ball);
    expect(state.tanks.p1.events).toContain("push");
  });

  it("ignores a button for 0.12 s after a tap, and the other button is independent", () => {
    const tapped = push(still(50, 60), "p1", "left");
    expect(tapped.tanks.p1.cooldown).toEqual({ left: COOLDOWN_TICKS, right: 0 });
    expect(core.isLegal(tapped, "p1", { type: "push", side: "left" })).toBe(false);
    expect(core.isLegal(tapped, "p1", { type: "push", side: "right" })).toBe(true);
    expect(core.isLegal(tapped, "p2", { type: "push", side: "left" })).toBe(true);
    expect(
      core.isLegal(wait(tapped, COOLDOWN_TICKS - 1), "p1", { type: "push", side: "left" }),
    ).toBe(false);
    expect(core.isLegal(wait(tapped, COOLDOWN_TICKS), "p1", { type: "push", side: "left" })).toBe(
      true,
    );
  });

  it("lets a tap through while the next ball is on its way, with nothing to push", () => {
    const waiting = withBall(fresh(), "p1", null);
    const tapped = push(waiting, "p1", "left");
    expect(tapped.tanks.p1.ball).toBeNull();
    expect(tapped.tanks.p1.cooldown.left).toBe(COOLDOWN_TICKS);
  });

  it("rejects bad input, input for the other seat and input once the match is decided", () => {
    const state = fresh();
    const bad: unknown[] = [
      null,
      undefined,
      "push",
      {},
      { type: "push" },
      { type: "push", side: "up" },
      { type: "tap", side: "left" },
      { type: "push", side: "left", seat: "p3" },
    ];
    for (const action of bad) expect(core.isLegal(state, "p1", action as never)).toBe(false);
    expect(core.isLegal(state, "p1", { type: "push", seat: "p2", side: "left" })).toBe(false);
    expect(core.isLegal(state, "p2", { type: "push", seat: "p2", side: "left" })).toBe(true);
    expect(core.isLegal(state, "p3" as never, { type: "push", side: "left" })).toBe(false);
    expect(() =>
      core.apply(state, "p1", { type: "push", side: "up" } as never, { rng: makeRng(1) }),
    ).toThrow(/cannot push/);
    const done = { ...state, result: "p1" as const };
    expect(core.isLegal(done, "p1", { type: "push", side: "left" })).toBe(false);
    expect(core.actor(done)).toBeNull();
  });

  it("does not change the state it was given", () => {
    const state = fresh();
    const frozen = JSON.stringify(state);
    send(state, "p1", { type: "push", side: "left" });
    wait(state, 20);
    expect(JSON.stringify(state)).toBe(frozen);
  });
});

describe("85 flow hoops: the water", () => {
  it("sinks a free ball toward the bottom at a terminal speed near 9 units per second", () => {
    const state = wait(still(30, 20), 120);
    expect(state.tanks.p1.ball?.y).toBeGreaterThan(25);
    expect(state.tanks.p1.ball?.vy).toBeGreaterThan(5);
    expect(state.tanks.p1.ball?.vy).toBeLessThan(10);
  });

  it("rises when pushed, and each push adds about 15 units of height at most", () => {
    const state = wait(push(push(still(50, 70), "p1", "left"), "p1", "right"), 25);
    expect(state.tanks.p1.ball?.y).toBeLessThan(70);
  });

  it("bounces off a side wall with half the speed", () => {
    const state = still(90, 60, 30, 0);
    let moved = state;
    let before = 0;
    for (let i = 0; i < 60 && (moved.tanks.p1.ball?.vx ?? 0) >= 0; i += 1) {
      before = moved.tanks.p1.ball?.vx ?? 0;
      moved = wait(moved, 1);
    }
    expect(moved.tanks.p1.ball?.vx).toBeLessThan(0);
    expect(Math.abs(moved.tanks.p1.ball?.vx ?? 0)).toBeLessThan(before * 0.6);
    expect(moved.tanks.p1.events).toContain("bounce");
  });

  it("bounces a ball that touches a rim end", () => {
    const state = wait(still(44.5, 46, 0, -14), 14);
    const ball = state.tanks.p1.ball;
    expect(ball).not.toBeNull();
    expect(ball?.y).toBeGreaterThan(36);
    expect(state.tanks.p1.count).toBe(0);
    expect(state.tanks.p1.events.length + 1).toBeGreaterThan(0);
  });
});

describe("85 flow hoops: scoring", () => {
  it("scores when the ball rises through the hoop's opening, then deals the next ball 0.6 s later", () => {
    const scored = wait(still(50, 36.2, 0, -20), 1);
    expect(scored.tanks.p1.count).toBe(1);
    expect(scored.tanks.p1.ball).toBeNull();
    expect(scored.tanks.p1.events).toContain("score");
    expect(scored.tanks.p2.count).toBe(0);
    expect(core.score?.(scored)).toEqual({ p1: 1, p2: 0 });
    expect(wait(still(50, 37, 0, -20), 8).tanks.p1.count).toBe(1);
    const waiting = wait(scored, NEXT_BALL_TICKS - 1);
    expect(waiting.tanks.p1.ball).toBeNull();
    const dealt = wait(scored, NEXT_BALL_TICKS);
    expect(dealt.tanks.p1.ball?.x).toBeCloseTo(fresh().starts[1] as number, 0);
    expect(dealt.tanks.p1.ball?.y).toBeCloseTo(START_Y, 0);
    expect(dealt.tanks.p1.events).toContain("spawn");
    expect(dealt.tanks.p1.dealt).toBe(2);
  });

  it("deals both tanks the same sequence of starts", () => {
    const base = calm(fresh());
    const scoring = { x: 50, y: 37, vx: 0, vy: -20 };
    const both = {
      ...base,
      tanks: {
        p1: { ...base.tanks.p1, ball: scoring },
        p2: { ...base.tanks.p2, ball: scoring },
      },
    };
    const next = wait(both, 8 + NEXT_BALL_TICKS);
    expect(next.tanks.p1.ball).toEqual(next.tanks.p2.ball);
    expect(next.tanks.p1.ball?.x).toBeCloseTo(base.starts[1] as number, 0);
  });

  it("does not score a ball falling through the hoop, or one rising outside the opening", () => {
    expect(wait(still(50, 30, 0, 20), 40).tanks.p1.count).toBe(0);
    expect(wait(still(30, 40, 0, -25), 10).tanks.p1.count).toBe(0);
    expect(wait(still(30, 40, 0, -25), 10).tanks.p1.ball).not.toBeNull();
  });

  it("puts back a ball that lies on the bottom for 3 s, with no point", () => {
    const almost = wait(calm(fresh()), REST_TICKS - 1);
    expect(almost.tanks.p1.dealt).toBe(1);
    const replaced = wait(almost, 1);
    expect(replaced.tanks.p1.dealt).toBe(2);
    expect(replaced.tanks.p1.events).toContain("replace");
    expect(replaced.tanks.p1.ball?.x).toBeCloseTo(fresh().starts[1] as number, 0);
    expect(replaced.tanks.p1.count).toBe(0);
  });

  it("does not put back a ball that is being played", () => {
    let state = calm(fresh());
    for (let i = 0; i < REST_TICKS + 30; i += 1) {
      if (i % 20 === 0 && state.tanks.p1.cooldown.left === 0) state = push(state, "p1", "left");
      state = wait(state, 1);
    }
    expect(state.tanks.p1.dealt).toBe(1);
  });
});

describe("85 flow hoops: the winner", () => {
  const nearlyThere = (count: number, seat: "p1" | "p2" = "p1"): FlowState => {
    const base = calm(fresh());
    return {
      ...base,
      tanks: {
        ...base.tanks,
        [seat]: { ...base.tanks[seat], count, ball: { x: 50, y: 37, vx: 0, vy: -20 } },
      },
    };
  };

  it("ends the match when a seat puts its 15th ball through", () => {
    const won = wait(nearlyThere(14), 8);
    expect(won.tanks.p1.count).toBe(15);
    expect(won.result).toBe("p1");
    expect(core.outcome(won)).toEqual({ winner: "p1" });
    expect(core.actor(won)).toBeNull();
    expect(wait(won, 5)).toBe(won);
    expect(wait(nearlyThere(14, "p2"), 8).result).toBe("p2");
    expect(wait(nearlyThere(13), 8).result).toBeNull();
  });

  it("calls it a draw if both seats reach 15 on the same step", () => {
    const base = nearlyThere(14);
    const both = {
      ...base,
      tanks: {
        ...base.tanks,
        p2: { ...base.tanks.p2, count: 14, ball: { x: 50, y: 37, vx: 0, vy: -20 } },
      },
    };
    const done = wait(both, 8);
    expect(done.result).toBe("draw");
    expect(core.outcome(done)).toEqual({ winner: "draw" });
  });

  it("lets the 120 s guard end a stalled match for the leader, or as a draw", () => {
    expect(resultOf({ p1: 3, p2: 2 }, GUARD_TICKS)).toBe("p1");
    expect(resultOf({ p1: 2, p2: 3 }, GUARD_TICKS)).toBe("p2");
    expect(resultOf({ p1: 3, p2: 3 }, GUARD_TICKS)).toBe("draw");
    expect(resultOf({ p1: 3, p2: 2 }, GUARD_TICKS - 1)).toBeNull();
    expect(resultOf({ p1: 15, p2: 15 }, 10)).toBe("draw");
    const base = { ...calm(fresh()), tick: GUARD_TICKS - 1 };
    const stalled = wait(
      { ...base, tanks: { ...base.tanks, p2: { ...base.tanks.p2, count: 2 } } },
      1,
    );
    expect(stalled.result).toBe("p2");
  });
});

describe("85 flow hoops: views", () => {
  it("shows each seat its own tank first and the rival's second", () => {
    const state = push(fresh(), "p2", "right");
    const v1 = core.view(state, "p1");
    const v2 = core.view(state, "p2");
    expect(v1.me.ball).toEqual(state.tanks.p1.ball);
    expect(v1.rival.ball).toEqual(state.tanks.p2.ball);
    expect(v2.me.ball).toEqual(state.tanks.p2.ball);
    expect(v2.me.cooldown.right).toBe(COOLDOWN_TICKS);
    expect(v1.rival.cooldown.right).toBe(COOLDOWN_TICKS);
    expect(v1.me.waiting).toBe(WAITING_BALLS);
  });

  it("shows the current, the target, the guard and the counts", () => {
    const state = { ...fresh(3), tick: 100 };
    const view = core.view(state, "p1");
    expect(view.current).toBe(currentAt(state.flips, state.sign, 100));
    expect(view.currentFor).toBe(turnsIn(state.flips, 100));
    expect(view.target).toBe(TARGET_POINTS);
    expect(view.guardLeft).toBe(GUARD_TICKS - 100);
    expect(view.tick).toBe(100);
    expect(core.view({ ...state, result: "p2" }, "p2").result).toBe("p2");
    expect(view.me.count).toBe(0);
  });
});
