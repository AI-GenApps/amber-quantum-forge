import { describe, expect, it } from "vitest";
import {
  COURT_L,
  COURT_W,
  CRAB_R,
  GUARD_TICKS,
  HIT_COOLDOWN_TICKS,
  NET_Y,
  PAUSE_TICKS,
  START_X,
  START_Y,
  TARGET_POINTS,
  TOSS_Z,
} from "./constants";
import { act, fresh, rally, standAt, wait, withCrab } from "./helpers.testkit";
import { core, metadata } from "./index";
import { canHit, clampTarget } from "./rules";
import type { VolleyState } from "./types";

const ctx = { rng: { next: () => 0 } } as never;

describe("46 crab volley: metadata and setup", () => {
  it("exports the id, kind and catalog metadata", () => {
    expect(core.id).toBe("46-crab-volley");
    expect(core.kind).toBe("realtime");
    expect(core.step).toBeDefined();
    expect(core.bot).toBeDefined();
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(metadata).toEqual({
      id: 46,
      slug: "crab-volley",
      name: "Crab Volley",
      arch: "RP",
      minTouchPoints: 2,
      hasBot: true,
    });
  });

  it("starts with both crabs mid-half, the first seat serving after a pause", () => {
    const state = fresh(1, "p2");
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 0 });
    expect(state.server).toBe("p2");
    expect(state.phase).toBe("pause");
    expect(state.pauseLeft).toBe(PAUSE_TICKS);
    expect(state.crabs.p1).toMatchObject({ x: START_X, y: START_Y });
    expect(state.crabs.p2).toMatchObject({ x: COURT_W - START_X, y: COURT_L - START_Y });
  });
});

describe("46 crab volley: input", () => {
  it("accepts a move or a release from either seat and refuses anything else", () => {
    const state = fresh();
    for (const seat of ["p1", "p2"] as const) {
      expect(core.isLegal(state, seat, { type: "move", x: 10, y: 120 })).toBe(true);
      expect(core.isLegal(state, seat, { type: "move", x: -500, y: 9999 })).toBe(true);
      expect(core.isLegal(state, seat, { type: "release" })).toBe(true);
    }
    const bad: unknown[] = [
      { type: "move", x: Number.NaN, y: 100 },
      { type: "move", x: 10, y: Number.POSITIVE_INFINITY },
      { type: "move", x: "10", y: 100 },
      { type: "move", y: 100 },
      { type: "jump" },
      { type: "hit" },
      null,
      "move",
    ];
    for (const action of bad) {
      expect(core.isLegal(state, "p1", action as never)).toBe(false);
    }
    expect(core.isLegal(state, "p3" as never, { type: "release" })).toBe(false);
  });

  it("refuses all input once the match is over", () => {
    const over: VolleyState = { ...fresh(), winner: "p1" };
    expect(core.actor(over)).toBeNull();
    expect(core.isLegal(over, "p1", { type: "release" })).toBe(false);
    expect(core.step?.(over, ctx)).toBe(over);
  });

  it("clamps a target into the seat's own half, in the seat's own frame", () => {
    expect(clampTarget(-20, 0)).toEqual({ x: CRAB_R, y: NET_Y + CRAB_R });
    expect(clampTarget(500, 500)).toEqual({ x: COURT_W - CRAB_R, y: COURT_L - CRAB_R });
    const p1 = act(fresh(), "p1", { type: "move", x: 30, y: 10 });
    expect(p1.crabs.p1).toMatchObject({ tx: 30, ty: NET_Y + CRAB_R });
    const p2 = act(fresh(), "p2", { type: "move", x: 30, y: 10 });
    expect(p2.crabs.p2).toMatchObject({ tx: COURT_W - 30, ty: COURT_L - (NET_Y + CRAB_R) });
  });

  it("stops the crab where it is on release, and never mutates the old state", () => {
    const state = fresh();
    const copy = JSON.stringify(state);
    const moving = wait(act(state, "p1", { type: "move", x: 10, y: 180 }), 10);
    const stopped = wait(act(moving, "p1", { type: "release" }), 10);
    expect(JSON.stringify(state)).toBe(copy);
    expect(stopped.crabs.p1.x).toBeCloseTo(moving.crabs.p1.x, 5);
    expect(stopped.crabs.p1.speed).toBe(0);
  });
});

describe("46 crab volley: crabs", () => {
  it("runs at 90 units per second at most and stays in its half", () => {
    let state = act(fresh(), "p1", { type: "move", x: 50, y: 95 });
    state = wait(state, 60);
    expect(state.crabs.p1.y).toBeGreaterThanOrEqual(NET_Y + CRAB_R);
    const far = wait(act(fresh(), "p1", { type: "move", x: 91, y: 181 }), 30);
    const travelled = Math.hypot(far.crabs.p1.x - START_X, far.crabs.p1.y - START_Y);
    expect(travelled).toBeCloseTo(45, 0);
    expect(far.crabs.p1.speed).toBe(1);
  });

  it("reports a fraction of the cap when it arrives inside a step", () => {
    const state = wait(act(fresh(), "p1", { type: "move", x: START_X + 0.75, y: START_Y }), 1);
    expect(state.crabs.p1.speed).toBeCloseTo(0.5, 5);
    expect(state.crabs.p1.x).toBeCloseTo(START_X + 0.75, 5);
  });
});

describe("46 crab volley: serve and hits", () => {
  it("tosses the ball above the server after the pause", () => {
    const state = wait(fresh(1, "p2"), PAUSE_TICKS);
    expect(state.phase).toBe("rally");
    expect(state.ball).toMatchObject({ x: COURT_W - START_X, y: COURT_L - START_Y, z: TOSS_Z });
    expect(state.ball.lastHitter).toBeNull();
  });

  it("hits a standing serve short and sends it over the net toward the rival", () => {
    let state = wait(fresh(), PAUSE_TICKS);
    for (let i = 0; i < 200 && state.ball.touches === 0; i += 1) state = wait(state, 1);
    expect(state.ball.lastHitter).toBe("p1");
    expect(state.ball.vy).toBeCloseTo(-70, 5);
    expect(state.ball.vz).toBeGreaterThan(30);
    expect(state.ball.touches).toBe(1);
  });

  it("mirrors the hit for seat 2", () => {
    let state = wait(fresh(1, "p2"), PAUSE_TICKS);
    for (let i = 0; i < 200 && state.ball.touches === 0; i += 1) state = wait(state, 1);
    expect(state.ball.lastHitter).toBe("p2");
    expect(state.ball.vy).toBeCloseTo(70, 5);
  });

  it("hits harder from a running crab and sideways by the contact offset", () => {
    const base = withCrab(rally({ x: 59, y: 140, z: 10, lastHitter: "p2", crossed: true }), "p1", {
      x: 50,
      y: 140,
      tx: 50,
      ty: 100,
    });
    const hit = wait(base, 1);
    expect(hit.ball.vy).toBeCloseTo(-110, 5);
    expect(hit.ball.vx).toBeCloseTo(5.4, 5);
    expect(hit.crabs.p1.cooldown).toBe(HIT_COOLDOWN_TICKS);
  });

  it("needs the ball low, in reach, the crab rested and the ball not its own", () => {
    const crab = { ...fresh().crabs.p1, x: 50, y: 140, cooldown: 0 };
    const ball = rally({ x: 50, y: 140, z: 10 }).ball;
    expect(canHit(ball, crab, "p1")).toBe(true);
    expect(canHit({ ...ball, z: 14 }, crab, "p1")).toBe(false);
    expect(canHit({ ...ball, x: 61 }, crab, "p1")).toBe(false);
    expect(canHit(ball, { ...crab, cooldown: 3 }, "p1")).toBe(false);
    expect(canHit({ ...ball, lastHitter: "p1", crossed: false }, crab, "p1")).toBe(false);
    expect(canHit({ ...ball, lastHitter: "p1", crossed: true }, crab, "p1")).toBe(true);
  });

  it("does not let a seat touch the ball twice before it crosses the net", () => {
    const state = standAt(
      rally({ x: 50, y: 120, z: 8, vz: 0, vx: 0, vy: 0, lastHitter: "p1", crossed: false }),
      "p1",
      50,
      120,
    );
    const next = wait(state, 1);
    expect(next.ball.touches).toBe(0);
    expect(next.ball.lastHitter).toBe("p1");
  });

  it("marks a ball hit from beside the net as already across", () => {
    const state = standAt(rally({ x: 50, y: 93, z: 8, vx: 0, vy: 0, vz: 0 }), "p1", 50, 100);
    const next = wait(state, 1);
    expect(next.ball.lastHitter).toBe("p1");
    expect(next.ball.crossed).toBe(true);
  });
});

describe("46 crab volley: points", () => {
  const land = (ball: Partial<VolleyState["ball"]>, server: "p1" | "p2" = "p1") => {
    const base = rally({ vx: 0, vy: 0, vz: -10, z: 0.05, ...ball });
    return wait({ ...base, server }, 1);
  };

  it("scores for the hitter when the ball lands in the rival half", () => {
    const next = land({ x: 40, y: 40, lastHitter: "p1", crossed: true });
    expect(next.points).toEqual({ p1: 1, p2: 0 });
    expect(next.last).toMatchObject({ winner: "p1", reason: "landed" });
    expect(next.phase).toBe("pause");
    expect(next.server).toBe("p2");
  });

  it("scores for the other seat when the ball lands in the hitter's own half", () => {
    const next = land({ x: 40, y: 150, lastHitter: "p1", crossed: true });
    expect(next.points).toEqual({ p1: 0, p2: 1 });
    expect(next.last?.reason).toBe("own-half");
  });

  it("scores for the other seat when the ball lands out of the lines", () => {
    for (const spot of [
      { x: -3, y: 40 },
      { x: 103, y: 40 },
      { x: 40, y: -3 },
      { x: 40, y: 195 },
    ]) {
      const next = land({ ...spot, lastHitter: "p1", crossed: true });
      expect(next.points.p2).toBe(1);
      expect(next.last?.reason).toBe("out");
    }
  });

  it("scores for the seat 2 hitter in its own mirrored way", () => {
    const next = land({ x: 40, y: 150, lastHitter: "p2", crossed: true });
    expect(next.points.p2).toBe(1);
    expect(next.last?.reason).toBe("landed");
  });

  it("gives a net fault to the other seat when the ball crosses the net below 12", () => {
    const state = rally({
      x: 50,
      y: 95.2,
      z: 5,
      vx: 0,
      vy: -70,
      vz: 5,
      lastHitter: "p1",
      crossed: false,
    });
    const next = wait(state, 1);
    expect(next.points).toEqual({ p1: 0, p2: 1 });
    expect(next.last?.reason).toBe("net");
  });

  it("lets a high ball cross the net and marks it as crossed", () => {
    const state = rally({ x: 50, y: 95.2, z: 30, vy: -70, vz: 0, lastHitter: "p1" });
    const next = wait(state, 1);
    expect(next.points).toEqual({ p1: 0, p2: 0 });
    expect(next.ball.crossed).toBe(true);
  });

  it("gives the serve to the rival when the toss lands unhit", () => {
    const tossed = wait(fresh(), PAUSE_TICKS);
    const state = wait(act(tossed, "p1", { type: "move", x: 95, y: 185 }), 120);
    expect(state.points).toEqual({ p1: 0, p2: 1 });
    expect(state.last?.reason).toBe("serve");
    expect(state.server).toBe("p2");
  });

  it("pauses after a point, then tosses for the other server", () => {
    const scored = land({ x: 40, y: 40, lastHitter: "p1", crossed: true });
    const next = wait(scored, PAUSE_TICKS);
    expect(next.phase).toBe("rally");
    expect(next.ball.z).toBe(TOSS_Z);
    expect(next.ball.lastHitter).toBeNull();
    expect(next.ball.x).toBeCloseTo(next.crabs.p2.x, 5);
  });
});

describe("46 crab volley: winning", () => {
  it("ends at five points for the seat that reaches them", () => {
    const state = rally({
      vx: 0,
      vy: 0,
      vz: -10,
      z: 0.05,
      x: 40,
      y: 40,
      lastHitter: "p1",
      crossed: true,
    });
    const next = wait({ ...state, points: { p1: TARGET_POINTS - 1, p2: 3 } }, 1);
    expect(next.winner).toBe("p1");
    expect(core.outcome(next)).toEqual({ winner: "p1" });
    expect(core.actor(next)).toBeNull();
    expect(core.score?.(next)).toEqual({ p1: 5, p2: 3 });
  });

  it("ends a stalled match at the guard: the leader wins, equal points draw", () => {
    const led = wait({ ...fresh(), tick: GUARD_TICKS - 1, points: { p1: 1, p2: 3 } }, 1);
    expect(core.outcome(led)).toEqual({ winner: "p2" });
    const tied = wait({ ...fresh(), tick: GUARD_TICKS - 1, points: { p1: 2, p2: 2 } }, 1);
    expect(core.outcome(tied)).toEqual({ winner: "draw" });
    const first = wait({ ...fresh(), tick: GUARD_TICKS - 1, points: { p1: 4, p2: 0 } }, 1);
    expect(core.outcome(first)).toEqual({ winner: "p1" });
  });
});

describe("46 crab volley: view and determinism", () => {
  it("shows each seat the court in its own frame", () => {
    const state = rally({ x: 30, y: 60, vx: 4, vy: 20, z: 5 });
    const one = core.view(state, "p1");
    const two = core.view(state, "p2");
    expect(one.ball).toMatchObject({ x: 30, y: 60, vx: 4, vy: 20 });
    expect(two.ball).toMatchObject({ x: 70, y: 130, vx: -4, vy: -20, z: 5 });
    expect(one.crabs.p1).toMatchObject({ x: START_X, y: START_Y });
    expect(two.crabs.p2).toMatchObject({ x: START_X, y: START_Y });
    expect(two.crabs.p1.y).toBeLessThan(NET_Y);
    expect(one.you).toBe("p1");
    expect(two.over).toBe(false);
    expect(one.last).toBeNull();
  });

  it("mirrors the last point's landing spot", () => {
    const scored = wait(
      rally({ vx: 0, vy: 0, vz: -10, z: 0.05, x: 40, y: 40, lastHitter: "p1", crossed: true }),
      1,
    );
    expect(core.view(scored, "p2").last).toMatchObject({ x: 60, y: 150, winner: "p1" });
  });

  it("plays the same match from the same seed and inputs", () => {
    const play = () => {
      let state = fresh(7);
      for (let i = 0; i < 400; i += 1) {
        if (i % 50 === 0)
          state = act(state, "p1", { type: "move", x: (i * 7) % 90, y: 120 + (i % 60) });
        state = wait(state, 1);
      }
      return JSON.stringify(state);
    };
    expect(play()).toBe(play());
  });
});
