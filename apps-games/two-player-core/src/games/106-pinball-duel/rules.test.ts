import { describe, expect, it } from "vitest";
import { createMatchRunner } from "../../match/runner";
import {
  DRAIN_Y,
  GUARD_TICKS,
  HOLD_LIMIT_TICKS,
  POST_LIGHT_TICKS,
  SERVE_PAUSE_TICKS,
  TABLE_HEIGHT,
  TARGET_POINTS,
} from "./constants";
import { pinballDuelCore as core, pinballDuelMeta } from "./index";
import { flipOf, fresh, makeRng, playing, send, wait } from "./testkit";
import type { PinballState } from "./types";

describe("106 Pinball Duel metadata and start", () => {
  it("describes itself for the catalog", () => {
    expect(core.id).toBe("106-pinball-duel");
    expect(core.kind).toBe("realtime");
    expect(pinballDuelMeta).toMatchObject({
      id: 106,
      slug: "pinball-duel",
      name: "Pinball Duel",
      arch: "RP",
      minTouchPoints: 4,
      hasBot: true,
    });
    expect(core.bot).toBeDefined();
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
  });

  it("starts with a waiting ball served toward the first seat", () => {
    const state = fresh(1, "p1");
    expect(state.pause).toBe(SERVE_PAUSE_TICKS);
    expect(state.serve.vy).toBeGreaterThan(0);
    expect(Math.hypot(state.serve.vx, state.serve.vy)).toBeCloseTo(40, 5);
    expect(state.points).toEqual({ p1: 0, p2: 0 });
    expect(state.winner).toBeNull();
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
    expect(fresh(1, "p2").serve.vy).toBeLessThan(0);
  });

  it("is deterministic for a seed and varies with it", () => {
    expect(fresh(7)).toEqual(fresh(7));
    expect(fresh(7).serve.vx).not.toBe(fresh(8).serve.vx);
  });

  it("holds the ball for 1.2 s and then serves it", () => {
    let state = wait(fresh(), SERVE_PAUSE_TICKS - 1);
    expect(state.ball.vx).toBe(0);
    expect(state.ball.vy).toBe(0);
    state = wait(state, 1);
    expect(state.pause).toBe(0);
    expect(state.events).toContain("serve");
    expect(Math.hypot(state.ball.vx, state.ball.vy)).toBeCloseTo(40, 5);
  });
});

describe("106 Pinball Duel inputs", () => {
  it("refuses malformed inputs and inputs after the match", () => {
    const state = fresh();
    expect(core.isLegal(state, "p1", flipOf("p1", "left", true))).toBe(true);
    expect(core.isLegal(state, "p1", flipOf("p2", "left", true))).toBe(false);
    expect(core.isLegal(state, "p2", flipOf("p1", "left", true))).toBe(false);
    expect(
      core.isLegal(state, "p1", { ...flipOf("p1", "left", true), side: "middle" as never }),
    ).toBe(false);
    expect(core.isLegal(state, "p1", { ...flipOf("p1", "left", true), down: 1 as never })).toBe(
      false,
    );
    expect(core.isLegal(state, "p1", { type: "tap" } as never)).toBe(false);
    expect(core.isLegal(state, "p3" as never, flipOf("p1", "left", true))).toBe(false);
    const over: PinballState = { ...state, winner: "p1" };
    expect(core.isLegal(over, "p1", flipOf("p1", "left", true))).toBe(false);
    expect(() => send(over, "p1", flipOf("p1", "left", true))).toThrow(/106-pinball-duel/);
  });

  it("does not change the state it was given and ignores a repeated finger", () => {
    const state = fresh();
    const frozen = JSON.stringify(state);
    const down = send(state, "p1", flipOf("p1", "left", true));
    expect(JSON.stringify(state)).toBe(frozen);
    expect(down.flippers.p1.left.down).toBe(true);
    expect(send(down, "p1", flipOf("p1", "left", true))).toBe(down);
    expect(send(down, "p1", flipOf("p1", "left", false)).flippers.p1.left.down).toBe(false);
  });

  it("raises a flipper in 0.08 s and lowers it in 0.12 s", () => {
    let state = send(fresh(), "p1", flipOf("p1", "right", true));
    state = wait(state, 4);
    expect(state.flippers.p1.right.lift).toBeLessThan(1);
    state = wait(state, 1);
    expect(state.flippers.p1.right.lift).toBe(1);
    expect(state.flippers.p1.left.lift).toBe(0);
    state = send(state, "p1", flipOf("p1", "right", false));
    state = wait(state, 7);
    expect(state.flippers.p1.right.lift).toBeGreaterThan(0);
    state = wait(state, 1);
    expect(state.flippers.p1.right.lift).toBe(0);
  });

  it("drops a flipper held longer than 0.5 s until the finger lifts and presses again", () => {
    let state = send(fresh(), "p2", flipOf("p2", "left", true));
    state = wait(state, HOLD_LIMIT_TICKS - 1);
    expect(state.flippers.p2.left.lift).toBe(1);
    state = wait(state, 1);
    expect(state.flippers.p2.left.locked).toBe(true);
    state = wait(state, 10);
    expect(state.flippers.p2.left.lift).toBe(0);
    expect(state.flippers.p2.left.down).toBe(true);
    state = send(state, "p2", flipOf("p2", "left", false));
    state = send(state, "p2", flipOf("p2", "left", true));
    expect(state.flippers.p2.left.locked).toBe(false);
    state = wait(state, 5);
    expect(state.flippers.p2.left.lift).toBe(1);
  });
});

describe("106 Pinball Duel scoring", () => {
  it("scores for the rival when the ball drains at a seat's end, and serves toward the loser", () => {
    const drained = wait(playing({ x: 50, y: DRAIN_Y + 0.5, vx: 0, vy: 40 }), 1);
    expect(drained.points).toEqual({ p1: 0, p2: 1 });
    expect(drained.events).toContain("drain");
    expect(drained.pause).toBe(SERVE_PAUSE_TICKS);
    expect(drained.serve.vy).toBeGreaterThan(0);
    const top = wait(playing({ x: 50, y: TABLE_HEIGHT - DRAIN_Y - 0.5, vx: 0, vy: -40 }), 1);
    expect(top.points).toEqual({ p1: 1, p2: 0 });
    expect(top.serve.vy).toBeLessThan(0);
    expect(core.score?.(top)).toEqual({ p1: 1, p2: 0 });
  });

  it("wins the match at five points, then stops", () => {
    const base = playing({ x: 50, y: TABLE_HEIGHT - DRAIN_Y - 0.5, vx: 0, vy: -40 });
    const almost: PinballState = { ...base, points: { p1: TARGET_POINTS - 1, p2: 3 } };
    const won = wait(almost, 1);
    expect(won.winner).toBe("p1");
    expect(core.outcome(won)).toEqual({ winner: "p1" });
    expect(core.actor(won)).toBeNull();
    const later = wait(won, 5);
    expect(later.points).toEqual(won.points);
    expect(later.tick).toBe(won.tick + 5);
    expect(later.events).toEqual([]);
    const seatTwo: PinballState = {
      ...playing({ x: 50, y: DRAIN_Y + 0.5, vx: 0, vy: 40 }),
      points: { p1: 0, p2: TARGET_POINTS - 1 },
    };
    expect(core.outcome(wait(seatTwo, 1))).toEqual({ winner: "p2" });
  });

  it("ends a stalled match at the guard: the leader wins, equal points draw", () => {
    const stalled = (points: { p1: number; p2: number }): PinballState => ({
      ...playing({ x: 50, y: 80, vx: 0, vy: 30 }),
      tick: GUARD_TICKS - 1,
      points,
    });
    expect(core.outcome(wait(stalled({ p1: 2, p2: 1 }), 1))).toEqual({ winner: "p1" });
    expect(core.outcome(wait(stalled({ p1: 1, p2: 3 }), 1))).toEqual({ winner: "p2" });
    expect(core.outcome(wait(stalled({ p1: 2, p2: 2 }), 1))).toEqual({ winner: "draw" });
    expect(core.outcome(wait({ ...stalled({ p1: 0, p2: 0 }), tick: 5 }, 1))).toBeNull();
  });

  it("lights a post for a moment when the ball strikes it", () => {
    let state = playing({ x: 50, y: 82, vx: 0, vy: 60 });
    for (let i = 0; i < 20 && !state.events.includes("post"); i += 1) state = wait(state, 1);
    expect(state.events).toContain("post");
    expect(state.lit[0]).toBe(0);
    expect(state.lit[1]).toBeNull();
    state = wait(state, 3);
    expect(state.lit[0]).toBe(3);
    state = wait(state, POST_LIGHT_TICKS + 1);
    expect(state.lit.every((age) => age === null)).toBe(true);
  });
});

describe("106 Pinball Duel views", () => {
  it("gives each seat the table in its own frame", () => {
    const state: PinballState = {
      ...playing({ x: 30, y: 120, vx: 10, vy: -20 }),
      points: { p1: 2, p2: 1 },
    };
    const one = core.view(state, "p1");
    const two = core.view(state, "p2");
    expect(one.ball).toEqual(state.ball);
    expect(two.ball).toEqual({ x: 70, y: TABLE_HEIGHT - 120, vx: -10, vy: 20 });
    expect(one.points).toEqual({ own: 2, rival: 1 });
    expect(two.points).toEqual({ own: 1, rival: 2 });
    expect(one.you).toBe("p1");
    expect(two.waiting).toBe(false);
    expect(fresh().pause).toBe(core.view(fresh(), "p1").pause);
    expect(core.view(fresh(), "p1").waiting).toBe(true);
    expect(core.view(state, "p1").ended).toBe(false);
  });

  it("puts the rival's flippers at the far end, turned a half turn", () => {
    const view = core.view(fresh(), "p1");
    expect(view.own.left.pivot.y).toBeGreaterThan(150);
    expect(view.rival.left.pivot.y).toBeLessThan(40);
    expect(view.rival.left.pivot.x).toBeCloseTo(100 - view.own.left.pivot.x, 6);
    const turned = core.view(fresh(), "p2");
    expect(turned.own.left.pivot).toEqual(view.own.left.pivot);
    const raised = core.view(send(fresh(), "p2", flipOf("p2", "right", true)), "p1");
    expect(raised.rival.right.down).toBe(true);
  });
});

describe("106 Pinball Duel inside a match", () => {
  it("runs through the match runner to a decided match", () => {
    const runner = createMatchRunner({ core, seed: 3, mode: "friend", makeRng });
    runner.begin();
    for (let i = 0; i < 400; i += 1) runner.tick();
    expect(runner.state().match.phase).toBe("playing");
    expect(runner.submit("p1", flipOf("p1", "left", true))).toBe(true);
    expect(runner.submit("p1", flipOf("p2", "left", true))).toBe(false);
    for (let i = 0; i < GUARD_TICKS + 600 && runner.state().match.phase !== "match-end"; i += 1) {
      runner.tick();
    }
    expect(runner.state().match.phase).toBe("match-end");
  });
});
