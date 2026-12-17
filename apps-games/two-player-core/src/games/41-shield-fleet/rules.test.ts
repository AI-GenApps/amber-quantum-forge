import { describe, expect, it } from "vitest";
import {
  BALL_RAMP_TICKS,
  CENTRE_X,
  FIRST_SHOT_TICKS,
  GUARD_TICKS,
  HULL_X_MAX,
  HULL_X_MIN,
  REPLAY_HITS,
  SHIELD_MAX_X,
  SHIELD_MIN_X,
  SHIELD_SPEED,
  SHOT_BUDGET,
  TARGET_HITS,
  TELEGRAPH_TICKS,
} from "./constants";
import { ballSpeed, crossingX, shotGapSeconds } from "./flight";
import { hullY, shieldY } from "./geometry";
import { act, ball, fresh, quiet, wait, withBalls } from "./helpers.testkit";
import { clampAim, core, metadata } from "./index";
import type { ShieldState } from "./types";

describe("41 shield fleet: metadata and setup", () => {
  it("exports the id, kind and catalog metadata", () => {
    expect(core.id).toBe("41-shield-fleet");
    expect(core.kind).toBe("realtime");
    expect(core.step).toBeDefined();
    expect(core.bot).toBeDefined();
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(metadata).toEqual({
      id: 41,
      slug: "shield-fleet",
      name: "Shield Fleet",
      arch: "RP",
      minTouchPoints: 2,
      hasBot: true,
    });
  });

  it("starts with shields in the middle and a seeded schedule for each boat", () => {
    const state = fresh(4);
    expect(state.shields).toEqual({ p1: CENTRE_X, p2: CENTRE_X });
    expect(state.hits).toEqual({ p1: 0, p2: 0 });
    expect(state.target).toBe(TARGET_HITS);
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 0 });
    for (const seat of ["p1", "p2"] as const) {
      expect(state.schedule[seat]).toHaveLength(SHOT_BUDGET);
      for (const shot of state.schedule[seat]) {
        expect(shot.targetX).toBeGreaterThanOrEqual(HULL_X_MIN);
        expect(shot.targetX).toBeLessThanOrEqual(HULL_X_MAX);
        expect(Math.abs(shot.jitter)).toBeLessThanOrEqual(0.15);
      }
      expect(Math.abs(state.boats[seat].fireAt - FIRST_SHOT_TICKS)).toBeLessThanOrEqual(9);
    }
    expect(state.schedule.p1).not.toEqual(state.schedule.p2);
    expect(fresh(4).schedule).toEqual(state.schedule);
    expect(fresh(5).schedule).not.toEqual(state.schedule);
  });

  it("puts each hull on its own edge with the shield 14 units in front", () => {
    expect(hullY("p1")).toBe(156);
    expect(hullY("p2")).toBe(4);
    expect(shieldY("p1")).toBe(142);
    expect(shieldY("p2")).toBe(18);
  });
});

describe("41 shield fleet: input and shield", () => {
  it("accepts a slide from either seat and refuses anything else", () => {
    const state = fresh();
    for (const seat of ["p1", "p2"] as const) {
      expect(core.isLegal(state, seat, { type: "slide", x: 30 })).toBe(true);
      expect(core.isLegal(state, seat, { type: "slide", x: -400 })).toBe(true);
    }
    const bad: unknown[] = [
      { type: "slide", x: Number.NaN },
      { type: "slide", x: Number.POSITIVE_INFINITY },
      { type: "slide", x: "30" },
      { type: "slide" },
      { type: "release" },
      null,
      "slide",
    ];
    for (const action of bad) expect(core.isLegal(state, "p1", action as never)).toBe(false);
    expect(core.isLegal(state, "p3" as never, { type: "slide", x: 5 })).toBe(false);
  });

  it("refuses all input once the match is over", () => {
    const over: ShieldState = { ...fresh(), winner: "p1" };
    expect(core.actor(over)).toBeNull();
    expect(core.isLegal(over, "p2", { type: "slide", x: 5 })).toBe(false);
    expect(core.step?.(over, { rng: undefined as never })).toBe(over);
  });

  it("clamps the aim to the sea and mirrors it into the world for seat 2", () => {
    expect(clampAim(-5)).toBe(SHIELD_MIN_X);
    expect(clampAim(500)).toBe(SHIELD_MAX_X);
    expect(act(fresh(), "p1", { type: "slide", x: 20 }).aims.p1).toBe(20);
    expect(act(fresh(), "p2", { type: "slide", x: 20 }).aims.p2).toBe(80);
    expect(act(fresh(), "p2", { type: "slide", x: -9 }).aims.p2).toBe(100 - SHIELD_MIN_X);
  });

  it("slides at 140 units per second at most and stops on the target", () => {
    const state = wait(quiet(act(fresh(), "p1", { type: "slide", x: 11 })), 15);
    expect(state.shields.p1).toBeCloseTo(CENTRE_X - SHIELD_SPEED * 0.25, 5);
    const arrived = wait(state, 60);
    expect(arrived.shields.p1).toBe(11);
    const top = wait(quiet(act(fresh(), "p2", { type: "slide", x: 11 })), 90);
    expect(top.shields.p2).toBe(89);
  });

  it("does not change the state it was given", () => {
    const state = fresh();
    const copy = JSON.stringify(state);
    act(state, "p1", { type: "slide", x: 5 });
    wait(state, 200);
    expect(JSON.stringify(state)).toBe(copy);
  });
});

describe("41 shield fleet: cannons", () => {
  it("shows a telegraph 0.4 s before a shot and fires a ball straight at its target", () => {
    const state = fresh(2);
    const fireAt = state.boats.p1.fireAt;
    const before = wait(state, fireAt - TELEGRAPH_TICKS - 1);
    expect(core.view(before, "p1").telegraphs.p1).toBeNull();
    const warned = wait(before, 1);
    const warning = core.view(warned, "p1").telegraphs.p1;
    expect(warning).toEqual({ targetX: state.schedule.p1[0]?.targetX, left: TELEGRAPH_TICKS });
    const fired = wait(warned, TELEGRAPH_TICKS);
    const shot = fired.balls.find((b) => b.shooter === "p1");
    expect(shot).toBeDefined();
    expect(shot?.targetX).toBe(state.schedule.p1[0]?.targetX);
    expect(Math.hypot(shot?.vx ?? 0, shot?.vy ?? 0)).toBeCloseTo(ballSpeed(fireAt), 5);
    expect(shot?.vy).toBeLessThan(0);
    expect(fired.events.some((e) => e.kind === "fire" && e.seat === "p1")).toBe(true);
    expect(fired.boats.p1.shot).toBe(1);
    expect(core.view(fired, "p1").telegraphs.p1).toBeNull();
  });

  it("fires faster as the match goes on: balls speed up to 110 and gaps shrink to 0.9 s", () => {
    expect(ballSpeed(0)).toBe(60);
    expect(ballSpeed(BALL_RAMP_TICKS / 2)).toBe(85);
    expect(ballSpeed(BALL_RAMP_TICKS)).toBe(110);
    expect(ballSpeed(BALL_RAMP_TICKS * 3)).toBe(110);
    expect(shotGapSeconds(0)).toBeCloseTo(1.6, 9);
    expect(shotGapSeconds(40 * 60)).toBeCloseTo(0.9, 9);
    expect(shotGapSeconds(40 * 600)).toBeCloseTo(0.9, 9);
  });

  it("keeps one boat's fire independent of what the other seat does", () => {
    const run = (moves: boolean) => {
      let state = fresh(7);
      for (let i = 0; i < 400; i += 1) {
        if (moves && i % 40 === 0) state = act(state, "p2", { type: "slide", x: (i * 7) % 90 });
        state = wait(state, 1);
      }
      return state;
    };
    const calm = run(false);
    const busy = run(true);
    expect(busy.boats.p1).toEqual(calm.boats.p1);
    expect(busy.schedule.p1).toEqual(calm.schedule.p1);
    expect(busy.balls.filter((b) => b.shooter === "p1")).toEqual(
      calm.balls.filter((b) => b.shooter === "p1"),
    );
  });

  it("finds where a straight shot crosses a line", () => {
    expect(crossingX({ x: 0, y: 0 }, { x: 10, y: 10 }, 5)).toBe(5);
    expect(crossingX({ x: 0, y: 0 }, { x: 10, y: 10 }, -5)).toBeNull();
    expect(crossingX({ x: 0, y: 3 }, { x: 10, y: 3 }, 5)).toBeNull();
  });
});

describe("41 shield fleet: block and hit", () => {
  it("blocks a ball that touches the shield and counts it for the defender", () => {
    const state = withBalls(fresh(), [ball({ shooter: "p2", x: 55, y: 141.5 })]);
    const next = wait(state, 1);
    expect(next.balls).toHaveLength(0);
    expect(next.blocks).toEqual({ p1: 1, p2: 0 });
    expect(next.hits).toEqual({ p1: 0, p2: 0 });
    expect(next.events).toEqual([{ kind: "block", seat: "p1", x: expect.any(Number), y: 142 }]);
  });

  it("blocks for seat 2 on its own shield line", () => {
    const state = withBalls(fresh(), [ball({ shooter: "p1", x: 45, y: 18.5 })]);
    const next = wait(state, 2);
    expect(next.blocks).toEqual({ p1: 0, p2: 1 });
  });

  it("lets a ball past the edge of the shield reach the hull for the shooter's hit", () => {
    const state = withBalls(fresh(), [ball({ shooter: "p2", x: 80, y: 141.5 })]);
    const crossed = wait(state, 2);
    expect(crossed.blocks.p1).toBe(0);
    expect(crossed.balls).toHaveLength(1);
    const reached = wait(crossed, 20);
    expect(reached.balls).toHaveLength(0);
    expect(reached.hits).toEqual({ p1: 0, p2: 1 });
  });

  it("scores seat 1's hit on the top hull", () => {
    const state = withBalls(fresh(), [ball({ shooter: "p1", x: 15, y: 18.5 })]);
    const next = wait(state, 30);
    expect(next.hits).toEqual({ p1: 1, p2: 0 });
  });

  it("emits block and hit events in the world frame", () => {
    const blocked = wait(withBalls(fresh(), [ball({ shooter: "p2", x: 50, y: 141.5 })]), 1);
    expect(blocked.events).toEqual([{ kind: "block", seat: "p1", x: expect.any(Number), y: 142 }]);
    const hit = wait(withBalls(fresh(), [ball({ shooter: "p2", x: 30, y: 155.5, vy: 60 })]), 1);
    expect(hit.events.some((e) => e.kind === "hit" && e.seat === "p1" && e.y === 156)).toBe(true);
  });
});

describe("41 shield fleet: winning", () => {
  const atNine = (hits: { p1: number; p2: number }): ShieldState => ({
    ...withBalls(fresh(), [ball({ shooter: "p2", x: 15, y: 155.5, vy: 60 })]),
    hits,
  });

  it("ends at ten hits for the shooter that reaches them", () => {
    const next = wait(atNine({ p1: 3, p2: 9 }), 1);
    expect(next.hits.p2).toBe(10);
    expect(core.outcome(next)).toEqual({ winner: "p2" });
    expect(core.actor(next)).toBeNull();
    expect(core.score?.(next)).toEqual({ p1: 3, p2: 10 });
  });

  it("replays a tie at ten from 8 to 8 for one more hit, then a second tie is a draw", () => {
    const both = {
      ...withBalls(fresh(), [
        ball({ shooter: "p2", x: 15, y: 155.5, vy: 60 }),
        ball({ shooter: "p1", x: 15, y: 4.5, vy: -60 }),
      ]),
      hits: { p1: 9, p2: 9 },
    };
    const tied = wait(both, 1);
    expect(core.outcome(tied)).toBeNull();
    expect(tied.hits).toEqual({ p1: REPLAY_HITS, p2: REPLAY_HITS });
    expect(tied.target).toBe(REPLAY_HITS + 1);
    expect(tied.replayed).toBe(true);
    const again = wait(
      {
        ...tied,
        balls: both.balls,
        hits: { p1: REPLAY_HITS, p2: REPLAY_HITS },
      },
      1,
    );
    expect(again.hits).toEqual({ p1: 9, p2: 9 });
    expect(core.outcome(again)).toEqual({ winner: "draw" });
  });

  it("ends at the guard: more hits win, then more blocks, then a draw", () => {
    const base = { ...quiet(fresh()), tick: GUARD_TICKS - 1 };
    const byHits = wait({ ...base, hits: { p1: 4, p2: 2 } }, 1);
    expect(core.outcome(byHits)).toEqual({ winner: "p1" });
    const bySeat2 = wait({ ...base, hits: { p1: 1, p2: 2 } }, 1);
    expect(core.outcome(bySeat2)).toEqual({ winner: "p2" });
    const byBlocks = wait({ ...base, hits: { p1: 2, p2: 2 }, blocks: { p1: 3, p2: 9 } }, 1);
    expect(core.outcome(byBlocks)).toEqual({ winner: "p2" });
    const drawn = wait({ ...base, hits: { p1: 2, p2: 2 }, blocks: { p1: 5, p2: 5 } }, 1);
    expect(core.outcome(drawn)).toEqual({ winner: "draw" });
  });
});

describe("41 shield fleet: view and determinism", () => {
  it("shows each seat the sea in its own frame, boat at the bottom", () => {
    const state = withBalls(act(fresh(), "p2", { type: "slide", x: 20 }), [
      ball({ shooter: "p1", x: 30, y: 120, vx: 3, vy: -60, targetX: 40 }),
    ]);
    const one = core.view(state, "p1");
    const two = core.view(state, "p2");
    expect(one.balls[0]).toMatchObject({ x: 30, y: 120, vx: 3, vy: -60, targetX: 40 });
    expect(two.balls[0]).toMatchObject({ x: 70, y: 40, vx: -3, vy: 60, targetX: 60 });
    expect(one.aims.p2).toBe(80);
    expect(two.aims.p2).toBe(20);
    expect(two.shields.p2).toBe(CENTRE_X);
    expect(one.you).toBe("p1");
    expect(two.over).toBe(false);
    expect(one.target).toBe(TARGET_HITS);
  });

  it("mirrors a telegraph and events for seat 2", () => {
    const state = fresh(3);
    const warned = wait(state, state.boats.p1.fireAt - 10);
    const world = core.view(warned, "p1").telegraphs.p1;
    const turned = core.view(warned, "p2").telegraphs.p1;
    expect(turned?.targetX).toBeCloseTo(100 - (world?.targetX ?? 0), 9);
    const blocked = wait(withBalls(fresh(), [ball({ shooter: "p2", x: 50, y: 141.5 })]), 1);
    expect(core.view(blocked, "p2").events[0]).toMatchObject({ kind: "block", seat: "p1", y: 18 });
  });

  it("plays the same match from the same seed and inputs", () => {
    const play = () => {
      let state = fresh(9);
      for (let i = 0; i < 600; i += 1) {
        if (i % 45 === 0) state = act(state, "p1", { type: "slide", x: (i * 11) % 90 });
        state = wait(state, 1);
      }
      return JSON.stringify(state);
    };
    expect(play()).toBe(play());
  });
});
