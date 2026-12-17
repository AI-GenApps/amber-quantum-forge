import { describe, expect, it } from "vitest";
import {
  BACK_PER_TICK,
  COOLDOWN_TICKS,
  EDGE_Y,
  FLY_BOX,
  GUARD_TICKS,
  HOLD_TICKS,
  OUT_PER_TICK,
  RESPAWN_TICKS,
  STUN_TICKS,
  TARGET_POINTS,
  TONGUE_REACH,
} from "./constants";
import { bounceMove, flyAfter } from "./fly";
import { clampSlide, tipOf } from "./frogs";
import { flyAt, fresh, makeRng, send, wait, withFly, withFrog } from "./helpers.testkit";
import { core, type FrogState, metadata } from "./index";
import { toWorldX } from "./rules";

/** Steps for a tongue to reach full length. */
const OUT_STEPS = Math.ceil(TONGUE_REACH / OUT_PER_TICK);
const FAR = flyAt(10, 30);

/** The rival frog is off to the side, so a full tongue does not touch it. */
const apart = (state: FrogState): FrogState => ({
  ...state,
  frogs: { ...state.frogs, p2: { ...state.frogs.p2, x: 20, targetX: 20 } },
});

describe("51 frog flies: setup and metadata", () => {
  it("has the catalog metadata and a one-round match", () => {
    expect(metadata).toEqual({
      id: 51,
      slug: "frog-flies",
      name: "Frog Flies",
      arch: "RP",
      minTouchPoints: 2,
      hasBot: true,
    });
    expect(core.id).toBe("51-frog-flies");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(core.bot).toBeDefined();
  });

  it("starts both frogs centred with the tongue home and the fly at the middle", () => {
    const state = fresh();
    expect(state.frogs.p1.x).toBe(50);
    expect(state.frogs.p2.x).toBe(50);
    expect(state.frogs.p1.tongue.phase).toBe("idle");
    expect(state.points).toEqual({ p1: 0, p2: 0 });
    expect(state.fly.x).toBe(50);
    expect(state.fly.y).toBe(80);
    expect(Math.hypot(state.fly.vx, state.fly.vy)).toBeCloseTo(0.4, 9);
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 0 });
  });

  it("is deterministic: the same seed and inputs give the same state", () => {
    const play = () => {
      let state = fresh(7);
      state = send(state, "p1", { type: "slide", x: 20 });
      state = wait(state, 200, 3);
      state = send(state, "p2", { type: "shoot" });
      return wait(state, 300, 3);
    };
    expect(play()).toEqual(play());
    expect(wait(fresh(7), 300, 1)).not.toEqual(wait(fresh(8), 300, 1));
  });
});

describe("51 frog flies: sliding", () => {
  it("slides at 60 units per second toward the target and stops on it", () => {
    let state = send(fresh(), "p1", { type: "slide", x: 30 });
    expect(state.frogs.p1.targetX).toBe(30);
    state = wait(state, 10);
    expect(state.frogs.p1.x).toBeCloseTo(40, 9);
    state = wait(state, 30);
    expect(state.frogs.p1.x).toBe(30);
  });

  it("clamps the target to the frog's range", () => {
    expect(send(fresh(), "p1", { type: "slide", x: 0 }).frogs.p1.targetX).toBe(12);
    expect(send(fresh(), "p1", { type: "slide", x: 100 }).frogs.p1.targetX).toBe(88);
    expect(clampSlide(50)).toBe(50);
  });

  it("turns seat 2's own-frame x into the meadow frame", () => {
    expect(toWorldX("p1", 20)).toBe(20);
    expect(toWorldX("p2", 20)).toBe(80);
    expect(send(fresh(), "p2", { type: "slide", x: 20 }).frogs.p2.targetX).toBe(80);
  });

  it("does not slide while the tongue is out or the frog is stunned", () => {
    let state = withFly(fresh(), FAR);
    state = send(send(state, "p1", { type: "shoot" }), "p1", { type: "slide", x: 20 });
    expect(wait(state, 5).frogs.p1.x).toBe(50);
    const stunned = send(withFrog(fresh(), "p1", { stun: 30 }), "p1", { type: "slide", x: 20 });
    expect(wait(stunned, 5).frogs.p1.x).toBe(50);
    expect(wait(stunned, 40).frogs.p1.x).toBeLessThan(50);
  });
});

describe("51 frog flies: the tongue", () => {
  it("goes out at 150 units per second, holds 0.15 s, then comes back at 200", () => {
    let state = send(apart(withFly(fresh(), FAR)), "p1", { type: "shoot" });
    expect(state.frogs.p1.tongue.phase).toBe("out");
    state = wait(state, 1, 5);
    expect(state.frogs.p1.tongue.len).toBeCloseTo(OUT_PER_TICK, 9);
    expect(tipOf("p1", state.frogs.p1)).toEqual({ x: 50, y: EDGE_Y.p1 - OUT_PER_TICK });
    state = wait(state, OUT_STEPS, 5);
    expect(state.frogs.p1.tongue.phase).toBe("hold");
    expect(state.frogs.p1.tongue.len).toBe(TONGUE_REACH);
    state = wait(state, HOLD_TICKS - 3, 5);
    expect(state.frogs.p1.tongue.phase).toBe("hold");
    state = wait(state, 2, 5);
    expect(state.frogs.p1.tongue.phase).toBe("back");
    expect(state.frogs.p1.tongue.len).toBe(TONGUE_REACH);
    state = wait(state, 1, 5);
    expect(state.frogs.p1.tongue.len).toBeCloseTo(TONGUE_REACH - BACK_PER_TICK, 6);
  });

  it("puts seat 2's tip on its own side and shoots toward the bottom", () => {
    const state = wait(send(apart(withFly(fresh(), FAR)), "p2", { type: "shoot" }), 4, 5);
    expect(tipOf("p2", state.frogs.p2).y).toBeCloseTo(EDGE_Y.p2 + 4 * OUT_PER_TICK, 9);
  });

  it("is legal to shoot only with the tongue home, no cooldown and no stun", () => {
    const state = fresh();
    expect(core.isLegal(state, "p1", { type: "shoot" })).toBe(true);
    const shot = send(state, "p1", { type: "shoot" });
    expect(core.isLegal(shot, "p1", { type: "shoot" })).toBe(false);
    expect(core.isLegal(shot, "p2", { type: "shoot" })).toBe(true);
    expect(core.isLegal(withFrog(state, "p1", { cooldown: 5 }), "p1", { type: "shoot" })).toBe(
      false,
    );
    expect(core.isLegal(withFrog(state, "p1", { stun: 5 }), "p1", { type: "shoot" })).toBe(false);
    expect(() => send(shot, "p1", { type: "shoot" })).toThrow(/cannot send shoot/);
  });

  it("allows the next shot 0.4 s after the tongue is back", () => {
    let state = send(apart(withFly(fresh(), FAR)), "p1", { type: "shoot" });
    while (state.frogs.p1.tongue.phase !== "idle") state = wait(state, 1, 5);
    expect(state.frogs.p1.cooldown).toBe(COOLDOWN_TICKS);
    expect(core.isLegal(state, "p1", { type: "shoot" })).toBe(false);
    state = wait(state, COOLDOWN_TICKS, 5);
    expect(core.isLegal(state, "p1", { type: "shoot" })).toBe(true);
  });

  it("gives the rival a point for an empty shot, once", () => {
    let state = send(apart(withFly(fresh(), FAR)), "p1", { type: "shoot" });
    while (state.frogs.p1.tongue.phase !== "idle") {
      expect(state.points.p2).toBe(0);
      state = wait(state, 1, 5);
    }
    expect(state.points).toEqual({ p1: 0, p2: 1 });
    expect(wait(state, 100, 5).points).toEqual({ p1: 0, p2: 1 });
  });
});

describe("51 frog flies: catching, blows and winning", () => {
  it("scores a catch, retracts at once and brings the fly back 0.8 s later at the centre", () => {
    let state = apart(withFly(fresh(), flyAt(50, 100)));
    state = send(state, "p1", { type: "shoot" });
    let steps = 0;
    while (state.points.p1 === 0 && steps < 100) {
      state = wait(state, 1, 5);
      steps += 1;
    }
    expect(state.points).toEqual({ p1: 1, p2: 0 });
    expect(state.frogs.p1.tongue.phase).toBe("back");
    expect(state.fly.respawn).toBe(RESPAWN_TICKS);
    expect(core.isLegal(state, "p1", { type: "shoot" })).toBe(false);
    while (state.frogs.p1.tongue.phase !== "idle") state = wait(state, 1, 5);
    expect(state.points).toEqual({ p1: 1, p2: 0 });
    while (state.fly.respawn > 0) state = wait(state, 1, 5);
    expect(state.fly.respawn).toBe(0);
    expect(state.fly.x).toBe(50);
    expect(state.fly.y).toBe(80);
  });

  it("does not catch a fly that is out of the meadow", () => {
    const hidden = flyAt(50, 100, { respawn: 400 });
    let state = send(apart(withFly(fresh(), hidden)), "p1", { type: "shoot" });
    state = wait(state, OUT_STEPS, 5);
    expect(state.points.p1).toBe(0);
  });

  it("scores a blow on the rival frog, stuns it and retracts at once", () => {
    let state = send(withFly(fresh(), FAR), "p1", { type: "shoot" });
    while (state.points.p1 === 0) state = wait(state, 1, 5);
    expect(state.frogs.p2.stun).toBe(STUN_TICKS);
    expect(state.frogs.p1.tongue.phase).toBe("back");
    expect(core.isLegal(state, "p2", { type: "shoot" })).toBe(false);
    const done = wait(state, 200, 5);
    expect(done.points).toEqual({ p1: 1, p2: 0 });
    expect(done.frogs.p2.stun).toBe(0);
  });

  it("misses a frog that slid out of the line", () => {
    let state = send(withFly(fresh(), FAR), "p1", { type: "shoot" });
    state = send(state, "p2", { type: "slide", x: 80 });
    state = wait(state, OUT_STEPS + 5, 5);
    expect(state.points.p1).toBe(0);
    expect(state.frogs.p2.x).toBeLessThan(50);
  });

  it("scores one point per shot even if the tongue stays over the fly", () => {
    let state = send(apart(withFly(fresh(), flyAt(50, 100))), "p1", { type: "shoot" });
    state = wait(state, 80, 5);
    expect(state.points.p1).toBe(1);
  });

  it("lets the seat that moves first take a fly caught by both tongues in the same step", () => {
    const base = withFly(fresh(1, "p2"), flyAt(50, 80));
    let state = send(send(base, "p1", { type: "shoot" }), "p2", { type: "shoot" });
    state = wait(state, 40, 5);
    expect(state.points.p2).toBe(1);
    expect(state.points.p1).toBe(0);
  });

  it("wins at 10 points", () => {
    const state = { ...fresh(), points: { p1: TARGET_POINTS - 1, p2: 3 } };
    const shot = send(apart(withFly(state, flyAt(50, 100))), "p1", { type: "shoot" });
    const done = wait(shot, 60, 5);
    expect(done.result).toBe("p1");
    expect(core.outcome(done)).toEqual({ winner: "p1" });
    expect(core.actor(done)).toBeNull();
    expect(wait(done, 5)).toBe(done);
    expect(core.isLegal(done, "p1", { type: "slide", x: 10 })).toBe(false);
  });

  it("gives seat 2 the win at 10 points and ends level points as a draw", () => {
    const high = { ...fresh(), points: { p1: 9, p2: 10 } };
    expect(wait(high, 1).result).toBe("p2");
    const level = { ...fresh(), points: { p1: 10, p2: 10 } };
    expect(wait(level, 1).result).toBe("draw");
    expect(core.outcome(wait(level, 1))).toEqual({ winner: "draw" });
  });

  it("ends a stalled match at 120 s: the leader wins, equal points draw", () => {
    const late = { ...fresh(), tick: GUARD_TICKS - 1 };
    expect(wait({ ...late, points: { p1: 2, p2: 4 } }, 1).result).toBe("p2");
    expect(wait({ ...late, points: { p1: 5, p2: 4 } }, 1).result).toBe("p1");
    expect(wait({ ...late, points: { p1: 4, p2: 4 } }, 1).result).toBe("draw");
    expect(wait(late, 1).tick).toBe(GUARD_TICKS);
  });
});

describe("51 frog flies: the fly", () => {
  it("flies at 24 units per second and stays inside its box", () => {
    let state = fresh(4);
    for (let i = 0; i < 3000; i += 1) {
      state = wait(state, 1, i);
      if (state.fly.respawn > 0) continue;
      expect(state.fly.x).toBeGreaterThanOrEqual(FLY_BOX.left);
      expect(state.fly.x).toBeLessThanOrEqual(FLY_BOX.right);
      expect(state.fly.y).toBeGreaterThanOrEqual(FLY_BOX.top);
      expect(state.fly.y).toBeLessThanOrEqual(FLY_BOX.bottom);
      expect(Math.hypot(state.fly.vx, state.fly.vy)).toBeCloseTo(0.4, 6);
      if (state.result !== null) break;
    }
  });

  it("changes heading every 0.8 to 1.5 s on a seeded schedule", () => {
    const rng = makeRng(2);
    let state = fresh(2);
    const turns: number[] = [];
    let lastV = state.fly.vx;
    for (let i = 1; i <= 1200; i += 1) {
      state = core.step?.(state, { rng }) ?? state;
      if (state.fly.vx !== lastV && Math.abs(state.fly.vx - lastV) > 1e-9) {
        turns.push(i);
        lastV = state.fly.vx;
      }
    }
    expect(turns.length).toBeGreaterThan(8);
    for (let i = 1; i < turns.length; i += 1) {
      const gap = (turns[i] as number) - (turns[i - 1] as number);
      expect(gap).toBeGreaterThanOrEqual(1);
    }
  });

  it("bounces gently off each side of its box", () => {
    expect(bounceMove({ x: 10.1, y: 80, vx: -0.4, vy: 0 })).toEqual({
      x: 10,
      y: 80,
      vx: 0.4,
      vy: 0,
    });
    expect(bounceMove({ x: 89.9, y: 80, vx: 0.4, vy: 0 }).vx).toBeCloseTo(-0.4, 9);
    expect(bounceMove({ x: 50, y: 30.1, vx: 0, vy: -0.4 }).vy).toBeCloseTo(0.4, 9);
    expect(bounceMove({ x: 50, y: 129.9, vx: 0, vy: 0.4 }).vy).toBeCloseTo(-0.4, 9);
    const there = flyAfter({ x: 50, y: 80, vx: 0.4, vy: 0 }, 150);
    expect(there.x).toBeCloseTo(50 + 0.4 * 100 - 0.4 * 50 + 0, 6);
  });
});

describe("51 frog flies: illegal input", () => {
  it("rejects malformed actions, other seats' actions and bad numbers", () => {
    const state = fresh();
    expect(core.isLegal(state, "p1", { type: "slide", x: Number.NaN })).toBe(false);
    expect(core.isLegal(state, "p1", { type: "slide", x: Number.POSITIVE_INFINITY })).toBe(false);
    expect(core.isLegal(state, "p1", { type: "slide", seat: "p2", x: 10 })).toBe(false);
    expect(core.isLegal(state, "p1", { type: "shoot", seat: "p2" })).toBe(false);
    expect(core.isLegal(state, "p2", { type: "shoot", seat: "p2" })).toBe(true);
    expect(core.isLegal(state, "p1", { type: "slide", seat: "p3" as never, x: 10 })).toBe(false);
    expect(core.isLegal(state, "p1", { type: "jump" } as never)).toBe(false);
    expect(core.isLegal(state, "p1", null as never)).toBe(false);
    expect(core.isLegal(state, "p1", "shoot" as never)).toBe(false);
    expect(() => send(state, "p1", { type: "slide", x: Number.NaN })).toThrow(/cannot send slide/);
  });

  it("does not change the state it was given", () => {
    const state = fresh();
    const copy = structuredClone(state);
    send(state, "p1", { type: "slide", x: 10 });
    wait(state, 50);
    expect(state).toEqual(copy);
  });
});

describe("51 frog flies: what each seat sees", () => {
  const out = { phase: "out", len: 12, hold: 0, scored: false } as const;

  it("shows seat 1 the meadow as it is, with its frog at the bottom", () => {
    const state = withFrog(withFly(fresh(), flyAt(30, 60, { vx: 0.1, vy: -0.2 })), "p1", {
      tongue: out,
    });
    const view = core.view(state, "p1");
    expect(view.you).toBe("p1");
    expect(view.me.x).toBe(50);
    expect(view.me.phase).toBe("out");
    expect(view.me.tip).toEqual({ x: 50, y: EDGE_Y.p1 - 12 });
    expect(view.me.ready).toBe(false);
    expect(view.rival.ready).toBe(false);
    expect(view.fly).toMatchObject({ x: 30, y: 60, vx: 0.1, vy: -0.2, present: true });
  });

  it("turns everything half a turn for seat 2 and counts points from its side", () => {
    let state = send(fresh(), "p2", { type: "slide", x: 20 });
    state = wait({ ...state, points: { p1: 1, p2: 4 } }, 10, 5);
    state = withFrog(withFly(state, flyAt(30, 60, { vx: 0.1, vy: -0.2 })), "p1", { tongue: out });
    const view = core.view(state, "p2");
    expect(view.me.x).toBeCloseTo(40, 9);
    expect(view.me.targetX).toBe(20);
    expect(view.rival.x).toBe(50);
    expect(view.rival.tip).toEqual({ x: 50, y: 8 + 12 });
    expect(view.fly.x).toBeCloseTo(70, 9);
    expect(view.fly.y).toBeCloseTo(100, 9);
    expect(view.fly.vx).toBeCloseTo(-0.1, 9);
    expect(view.fly.vy).toBeCloseTo(0.2, 9);
    expect(view.points).toEqual({ you: 4, rival: 1 });
    expect(view.me.ready).toBe(true);
    const shot = withFrog(state, "p2", { tongue: out });
    expect(core.view(shot, "p2").me.tip).toEqual({ x: 40, y: 160 - (8 + 12) });
    expect(core.view(shot, "p1").rival.tip).toEqual({ x: 60, y: 8 + 12 });
  });

  it("hides the fly while it respawns", () => {
    const view = core.view(withFly(fresh(), flyAt(50, 80, { respawn: 20 })), "p1");
    expect(view.fly.present).toBe(false);
    expect(view.fly.respawn).toBe(20);
  });
});
