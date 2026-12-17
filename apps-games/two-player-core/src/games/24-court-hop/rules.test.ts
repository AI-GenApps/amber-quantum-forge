import { describe, expect, it } from "vitest";
import {
  GUARD_STEPS,
  HIT_COOLDOWN,
  JUMP_STEPS,
  NET_CLEAR,
  PLAYER_X,
  RECOVER_STEPS,
  SERVE_PAUSE,
  TARGET_POINTS,
} from "./constants";
import { fresh, jump, makeRng, rally, wait } from "./helpers.testkit";
import { core, meta as metadata } from "./index";
import { canJump, outcome, winnerOf } from "./rules";
import type { Ball, CourtState } from "./types";

const ball = (x: number, y: number, vx = 0, vy = 0): Ball => ({ x, y, vx, vy });

/** A ball coming at seat 1's racket, inside the slab on the next step. */
const incoming = (y: number, patch: Partial<CourtState> = {}) =>
  rally(ball(PLAYER_X.p1 + 8, y, -60, 0), { lastHitter: "p2", ...patch });

describe("24 court hop: set-up", () => {
  it("has the catalog metadata and the real-time contract", () => {
    expect(metadata).toEqual({
      id: 24,
      slug: "court-hop",
      name: "Court Hop",
      arch: "RP",
      minTouchPoints: 2,
      hasBot: true,
    });
    expect(core.id).toBe("24-court-hop");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(core.bot).toBeDefined();
  });

  it("starts with a serve pause and the first seat serving", () => {
    for (const first of ["p1", "p2"] as const) {
      const state = fresh(1, first);
      expect(state.phase).toBe("serve");
      expect(state.server).toBe(first);
      expect(state.wait).toBe(SERVE_PAUSE);
      expect(state.score).toEqual({ p1: 0, p2: 0 });
      expect(core.actor(state)).toBe("both");
      expect(core.outcome(state)).toBeNull();
    }
  });

  it("pops the ball off after 1.2 s and clears the net", () => {
    let state = wait(fresh(), SERVE_PAUSE - 1);
    expect(state.phase).toBe("serve");
    expect(state.ball.vx).toBe(0);
    state = wait(state, 1);
    expect(state.phase).toBe("rally");
    expect(state.lastHitter).toBe("p1");
    expect(state.ball.vx).toBeGreaterThan(0);
    expect(state.events).toContain("serve");
    const later = wait(state, 40);
    expect(later.ball.x).toBeGreaterThan(state.ball.x);
    expect(later.score).toEqual({ p1: 0, p2: 0 });
  });
});

describe("24 court hop: jumping", () => {
  it("accepts a tap on the ground and ignores one in the air or in recovery", () => {
    const state = fresh();
    expect(core.isLegal(state, "p1", { type: "jump" })).toBe(true);
    const up = jump(state, "p1");
    expect(up.jumps.p1.air).toBe(1);
    expect(core.isLegal(up, "p1", { type: "jump" })).toBe(false);
    expect(core.isLegal(up, "p2", { type: "jump" })).toBe(true);
    expect(core.legalActions?.(up, "p1")).toEqual([]);
    expect(core.legalActions?.(up, "p2")).toEqual([{ type: "jump" }]);
    const landed = wait(up, JUMP_STEPS - 1);
    expect(landed.jumps.p1).toEqual({ air: 0, recover: RECOVER_STEPS });
    expect(canJump(landed.jumps.p1)).toBe(false);
    expect(core.isLegal(landed, "p1", { type: "jump" })).toBe(false);
    const ready = wait(landed, RECOVER_STEPS);
    expect(core.isLegal(ready, "p1", { type: "jump" })).toBe(true);
  });

  it("rejects an unknown action type and any jump after the match is decided", () => {
    const state = fresh();
    expect(core.isLegal(state, "p1", { type: "dive" } as never)).toBe(false);
    const over = { ...state, score: { p1: TARGET_POINTS, p2: 0 } };
    expect(core.isLegal(over, "p1", { type: "jump" })).toBe(false);
    expect(core.actor(over)).toBeNull();
  });

  it("lifts the racket head to its peak mid-jump and is deterministic", () => {
    const state = wait(jump(fresh(), "p1"), JUMP_STEPS / 2 - 1);
    expect(core.view(state, "p1").rackets.p1).toBeCloseTo(44, 6);
    expect(core.view(state, "p2").rackets.p2).toBe(10);
    const again = wait(jump(fresh(), "p1"), JUMP_STEPS / 2 - 1);
    expect(again).toEqual(state);
  });

  it("does not change the state it is given", () => {
    const state = fresh();
    const frozen = structuredClone(state);
    jump(state, "p1");
    wait(state, 5);
    expect(state).toEqual(frozen);
  });
});

describe("24 court hop: returns", () => {
  it("returns a ball at the centre of the racket fast and flat", () => {
    const state = wait(incoming(10), 1);
    expect(state.lastHitter).toBe("p1");
    expect(state.hits).toBe(1);
    expect(state.ball.vx).toBeGreaterThan(130);
    expect(state.ball.vy).toBeLessThan(20);
    expect(state.cooldown.p1).toBe(HIT_COOLDOWN);
    expect(state.events).toContain("hit");
  });

  it("returns a ball on the rim as a slow lob", () => {
    const state = wait(incoming(18.5), 1);
    expect(state.hits).toBe(1);
    expect(Math.hypot(state.ball.vx, state.ball.vy)).toBeLessThan(100);
    expect(state.ball.vy).toBeGreaterThan(40);
  });

  it("misses a ball above or below the racket and ignores one that travels away", () => {
    expect(wait(incoming(40), 1).hits).toBe(0);
    const away = rally(ball(PLAYER_X.p1 + 8, 10, 60, 0), { lastHitter: "p1" });
    expect(wait(away, 1).hits).toBe(0);
  });

  it("does not hit again inside the 0.25 s cooldown", () => {
    const state = incoming(10, { cooldown: { p1: 5, p2: 0 } });
    expect(wait(state, 1).hits).toBe(0);
  });

  it("lets a jumping racket meet a high ball", () => {
    let state = incoming(40);
    state = { ...state, jumps: { ...state.jumps, p1: { air: 20, recover: 0 } } };
    expect(wait(state, 1).hits).toBe(1);
  });

  it("lets seat 2 return a ball and sends it toward seat 1", () => {
    const state = rally(ball(PLAYER_X.p2 - 8, 10, 60, 0), { lastHitter: "p1" });
    const next = wait(state, 1);
    expect(next.lastHitter).toBe("p2");
    expect(next.ball.vx).toBeLessThan(0);
  });

  it("speeds the ball up after the 8th hit of a rally", () => {
    const slow = wait(incoming(10, { hits: 4 }), 1);
    const fast = wait(incoming(10, { hits: 12 }), 1);
    expect(fast.ball.vx).toBeGreaterThan(slow.ball.vx * 1.1);
  });
});

describe("24 court hop: points", () => {
  it("scores for the other seat when a ball crosses the net below the tape", () => {
    const low = rally(ball(79.5, NET_CLEAR - 3, 60, 0), { lastHitter: "p1" });
    const next = wait(low, 1);
    expect(next.score).toEqual({ p1: 0, p2: 1 });
    expect(next.phase).toBe("serve");
    expect(next.server).toBe("p2");
    expect(next.events).toEqual(expect.arrayContaining(["net", "point"]));
    expect(next.wait).toBe(SERVE_PAUSE);
    expect(next.hits).toBe(0);
  });

  it("lets a ball above the tape cross", () => {
    const high = rally(ball(79.5, 30, 60, 0), { lastHitter: "p1" });
    const next = wait(high, 1);
    expect(next.score).toEqual({ p1: 0, p2: 0 });
    expect(next.phase).toBe("rally");
  });

  it("scores for the last hitter when the ball passes the back line unreturned", () => {
    const state = rally(ball(159.5, 30, 60, 0), { lastHitter: "p1" });
    expect(wait(state, 1).score).toEqual({ p1: 1, p2: 0 });
    const left = rally(ball(0.5, 30, -60, 0), { lastHitter: "p2" });
    expect(wait(left, 1).score).toEqual({ p1: 0, p2: 1 });
  });

  it("serves from the other seat after each point", () => {
    const state = wait(rally(ball(159.5, 30, 60, 0), { lastHitter: "p1" }), 1);
    expect(state.server).toBe("p2");
    const next = wait(state, SERVE_PAUSE);
    expect(next.phase).toBe("rally");
    expect(next.lastHitter).toBe("p2");
    expect(next.ball.vx).toBeLessThan(0);
  });

  it("bounces off the ground", () => {
    const state = rally(ball(60, 3, 20, -40), { lastHitter: "p1" });
    const next = wait(state, 1);
    expect(next.ball.vy).toBeGreaterThan(0);
    expect(next.events).toContain("bounce");
  });

  it("wins the match at 5 points", () => {
    const state = rally(ball(159.5, 30, 60, 0), {
      lastHitter: "p1",
      score: { p1: TARGET_POINTS - 1, p2: 3 },
    });
    const next = wait(state, 1);
    expect(winnerOf(next)).toBe("p1");
    expect(core.outcome(next)).toEqual({ winner: "p1" });
    const other = rally(ball(0.5, 30, -60, 0), {
      lastHitter: "p2",
      score: { p1: 2, p2: TARGET_POINTS - 1 },
    });
    expect(core.outcome(wait(other, 1))).toEqual({ winner: "p2" });
  });

  it("ends a stalled match: the leader wins, equal points is a draw", () => {
    const stalled = { ...fresh(), tick: GUARD_STEPS };
    expect(outcome(stalled)).toEqual({ winner: "draw" });
    expect(outcome({ ...stalled, score: { p1: 2, p2: 1 } })).toEqual({ winner: "p1" });
    expect(outcome({ ...stalled, score: { p1: 1, p2: 3 } })).toEqual({ winner: "p2" });
    expect(outcome({ ...fresh(), tick: GUARD_STEPS - 1 })).toBeNull();
  });

  it("shows both points in score and everything public in the view", () => {
    const state = { ...fresh(1, "p2"), score: { p1: 2, p2: 1 } };
    expect(core.score?.(state)).toEqual({ p1: 2, p2: 1 });
    const view = core.view(state, "p2");
    expect(view.you).toBe("p2");
    expect(view.target).toBe(TARGET_POINTS);
    expect(view.net).toEqual({ x: 80, height: 18 });
    expect(view.server).toBe("p2");
    expect(core.view(state, "p1").ball).toEqual(view.ball);
  });
});

describe("24 court hop: runner", () => {
  it("replays the same match from the same seed and inputs", async () => {
    const { createMatchRunner } = await import("../../match/runner");
    const play = () => {
      const runner = createMatchRunner({ core, seed: 3, mode: "friend", makeRng });
      runner.begin();
      for (let i = 0; i < 1500; i += 1) {
        if (i % 37 === 0) runner.submit("p1", { type: "jump" });
        if (i % 53 === 0) runner.submit("p2", { type: "jump" });
        runner.tick();
      }
      return runner.state().game;
    };
    expect(play()).toEqual(play());
  });
});
