import { describe, expect, it } from "vitest";
import { createMatchRunner } from "../../match/runner";
import {
  BALL_RADIUS,
  CENTER_X,
  CENTER_Y,
  KEEPER_RADIUS,
  KEEPER_SPEED,
  MATCH_TICKS,
  OVERTIME_TICKS,
  PAUSE_TICKS,
  PITCH_HEIGHT,
  PITCH_WIDTH,
  PLAYER_SPEED,
} from "./constants";
import { clampStick, miniSoccerCore as core, miniSoccerMeta } from "./index";
import { fresh, makeRng, release, send, steer, wait, withBall, withField } from "./testkit";
import type { SoccerState } from "./types";

/** A state with the ball just beside the bottom goal's mouth, ready to roll in. */
const nearBottomGoal = (patch: Partial<SoccerState> = {}): SoccerState => ({
  ...withBall(fresh(), { x: CENTER_X, y: PITCH_HEIGHT - 1, vy: 40 }),
  ...patch,
});

describe("108 Mini Soccer metadata and start", () => {
  it("describes itself for the catalog", () => {
    expect(core.id).toBe("108-mini-soccer");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(miniSoccerMeta).toMatchObject({
      id: 108,
      slug: "mini-soccer",
      name: "Mini Soccer",
      arch: "RP",
      minTouchPoints: 2,
      hasBot: true,
    });
    expect(core.bot).toBeDefined();
  });

  it("kicks off with the ball nudged toward the first seat and pieces on their own halves", () => {
    const one = fresh(1, "p1");
    expect(one.ball.x).toBe(CENTER_X);
    expect(one.ball.y).toBe(CENTER_Y);
    expect(one.ball.vy).toBeGreaterThan(9);
    expect(Math.hypot(one.ball.vx, one.ball.vy)).toBeCloseTo(10, 5);
    expect(fresh(1, "p2").ball.vy).toBeLessThan(-9);
    expect(one.teams.p1.field.y).toBeGreaterThan(CENTER_Y);
    expect(one.teams.p2.field.y).toBeLessThan(CENTER_Y);
    expect(one.teams.p1.keeper.y).toBe(PITCH_HEIGHT - KEEPER_RADIUS);
    expect(one.teams.p2.keeper.y).toBe(KEEPER_RADIUS);
    expect(one.clock).toBe(MATCH_TICKS);
    expect(one.goals).toEqual({ p1: 0, p2: 0 });
    expect(core.actor(one)).toBe("both");
    expect(core.outcome(one)).toBeNull();
  });

  it("is deterministic for a seed and varies with it", () => {
    expect(fresh(4)).toEqual(fresh(4));
    expect(fresh(4).ball.vx).not.toBe(fresh(5).ball.vx);
  });
});

describe("108 Mini Soccer inputs", () => {
  it("refuses a rival's seat, non-finite numbers and inputs after the match", () => {
    const state = fresh();
    expect(core.isLegal(state, "p1", steer("p1", 0.3, 0.3))).toBe(true);
    expect(core.isLegal(state, "p1", release("p1"))).toBe(true);
    expect(core.isLegal(state, "p1", steer("p2", 0.3, 0.3))).toBe(false);
    expect(core.isLegal(state, "p1", steer("p1", Number.NaN, 0))).toBe(false);
    expect(core.isLegal(state, "p1", steer("p1", 0, Number.POSITIVE_INFINITY))).toBe(false);
    expect(core.isLegal(state, "p1", { type: "kick", seat: "p1" } as never)).toBe(false);
    expect(core.isLegal(state, "p3" as never, release("p3" as never))).toBe(false);
    const over: SoccerState = { ...state, winner: "p2" };
    expect(core.isLegal(over, "p1", release("p1"))).toBe(false);
    expect(() => send(over, "p1", release("p1"))).toThrow(/108-mini-soccer/);
  });

  it("clamps a stick to full deflection and turns it into the world frame", () => {
    expect(clampStick(3, 0)).toEqual({ x: 1, y: 0 });
    expect(clampStick(1, 1).x).toBeCloseTo(Math.SQRT1_2, 6);
    expect(clampStick(0.2, -0.3)).toEqual({ x: 0.2, y: -0.3 });
    const up = send(fresh(), "p1", steer("p1", 0, 1));
    expect(up.teams.p1.sy).toBe(-1);
    const top = send(fresh(), "p2", steer("p2", 0.5, 1));
    expect(top.teams.p2.sy).toBeGreaterThan(0);
    expect(top.teams.p2.sx).toBeLessThan(0);
    const frozen = JSON.stringify(fresh());
    send(fresh(), "p1", steer("p1", 1, 1));
    expect(JSON.stringify(fresh())).toBe(frozen);
    expect(send(up, "p1", release("p1")).teams.p1.sy).toBe(0);
  });

  it("speeds the field player up to 52 units a second and brakes it when the stick lifts", () => {
    let state = withBall(send(fresh(), "p1", steer("p1", 0, 1)), { x: 90, y: 20 });
    state = wait(state, 6);
    const half = Math.hypot(state.teams.p1.field.vx, state.teams.p1.field.vy);
    expect(half).toBeGreaterThan(20);
    expect(half).toBeLessThan(PLAYER_SPEED);
    state = wait(state, 10);
    expect(Math.hypot(state.teams.p1.field.vx, state.teams.p1.field.vy)).toBeCloseTo(
      PLAYER_SPEED,
      5,
    );
    expect(state.teams.p1.field.vy).toBeLessThan(0);
    state = send(state, "p1", release("p1"));
    state = wait(state, 8);
    const slowing = Math.hypot(state.teams.p1.field.vx, state.teams.p1.field.vy);
    expect(slowing).toBeGreaterThan(0);
    expect(slowing).toBeLessThan(PLAYER_SPEED);
    state = wait(state, 12);
    expect(Math.hypot(state.teams.p1.field.vx, state.teams.p1.field.vy)).toBe(0);
  });

  it("keeps the field players on the pitch", () => {
    let state = withBall(send(fresh(), "p2", steer("p2", -1, -1)), { x: 50, y: 90 });
    state = wait(state, 300);
    const field = state.teams.p2.field;
    expect(field.x).toBeLessThanOrEqual(PITCH_WIDTH - 7 + 1e-9);
    expect(field.y).toBeGreaterThanOrEqual(7 - 1e-9);
    expect(field.vx).toBe(0);
  });
});

describe("108 Mini Soccer ball", () => {
  it("rolls to a stop at 24 units a second squared", () => {
    let state = withBall(fresh(), { x: 50, y: 90, vx: 48, vy: 0 });
    state = wait(state, 60);
    expect(state.ball.vx).toBeCloseTo(24, 0);
    state = wait(state, 60);
    expect(state.ball.vx).toBe(0);
    expect(state.ball.x).toBeGreaterThan(50 + 40);
  });

  it("is struck by a player running through it and dribbled by a slow one", () => {
    const run = (stickY: number) => {
      let state = withField(withBall(fresh(), { x: 30, y: 100 }), "p1", { x: 30, y: 118 });
      state = send(state, "p1", steer("p1", 0, stickY));
      let peak = 0;
      for (let i = 0; i < 40; i += 1) {
        state = wait(state, 1);
        peak = Math.max(peak, Math.hypot(state.ball.vx, state.ball.vy));
        if (state.events.includes("kick")) break;
      }
      return { state, peak };
    };
    const hard = run(1);
    expect(hard.state.events).toContain("kick");
    expect(hard.state.ball.vy).toBeLessThan(-60);
    const gentle = run(0.3);
    expect(gentle.peak).toBeLessThan(hard.peak);
    expect(Math.hypot(gentle.state.ball.vx, gentle.state.ball.vy)).toBeLessThan(40);
  });

  it("bounces off the walls with 70 percent of its speed", () => {
    let state = withBall(fresh(), { x: 12, y: 60, vx: -60, vy: 0 });
    let bounced = false;
    for (let i = 0; i < 30 && !bounced; i += 1) {
      state = wait(state, 1);
      bounced = state.events.includes("wall");
    }
    expect(bounced).toBe(true);
    expect(state.ball.vx).toBeGreaterThan(30);
    expect(state.ball.x).toBeGreaterThanOrEqual(BALL_RADIUS - 1e-6);
  });
});

describe("108 Mini Soccer keepers and players", () => {
  it("slides the keeper after the ball's x, 0.15 s late and never faster than 38 units a second", () => {
    let state = withBall(fresh(), { x: 20, y: 90, vx: 0, vy: 0 });
    state = wait(state, 5);
    expect(state.teams.p1.keeper.x).toBe(CENTER_X);
    state = wait(state, 20);
    const keeper = state.teams.p1.keeper;
    expect(keeper.x).toBeLessThan(CENTER_X);
    expect(Math.abs(keeper.vx)).toBeLessThanOrEqual(KEEPER_SPEED + 1e-9);
    state = wait(state, 120);
    expect(state.teams.p1.keeper.x).toBeCloseTo(40, 5);
    expect(state.teams.p2.keeper.x).toBeCloseTo(40, 5);
    expect(state.teams.p1.keeper.y).toBe(PITCH_HEIGHT - KEEPER_RADIUS);
  });

  it("pushes two players apart and does not let one through a keeper", () => {
    const pair = withField(withField(fresh(), "p1", { x: 50, y: 100 }), "p2", { x: 50, y: 108 });
    const apart = wait(pair, 2);
    const gap = Math.hypot(
      apart.teams.p1.field.x - apart.teams.p2.field.x,
      apart.teams.p1.field.y - apart.teams.p2.field.y,
    );
    expect(gap).toBeGreaterThanOrEqual(14 - 1e-6);
  });

  it("does not let a player through a keeper, who gives no ground", () => {
    const keeper = fresh().teams.p1.keeper;
    const overlapping = withField(withBall(fresh(), { x: 90, y: 20 }), "p1", {
      x: 50,
      y: 165,
      vy: 40,
    });
    const after = wait(overlapping, 1);
    const gap = Math.hypot(after.teams.p1.field.x - keeper.x, after.teams.p1.field.y - keeper.y);
    expect(gap).toBeGreaterThanOrEqual(13 - 1e-6);
    expect(after.teams.p1.keeper.y).toBe(keeper.y);
    expect(after.teams.p1.field.vy).toBeLessThan(40);
    const drive = send(
      withField(withBall(fresh(), { x: 90, y: 20 }), "p1", { x: 50, y: 130 }),
      "p1",
      steer("p1", 0, 1),
    );
    expect(wait(drive, 5).teams.p1.field.y).toBeLessThan(130);
  });
});

describe("108 Mini Soccer goals and clock", () => {
  it("counts a goal only when the whole ball is past the line, then pauses 1.5 s and kicks off", () => {
    let state = withBall(fresh(), { x: CENTER_X, y: PITCH_HEIGHT + BALL_RADIUS - 2, vy: 0 });
    state = wait(state, 1);
    expect(state.goals).toEqual({ p1: 0, p2: 0 });
    state = withBall(fresh(), { x: CENTER_X, y: PITCH_HEIGHT + BALL_RADIUS + 0.5, vy: 0 });
    const clock = state.clock;
    state = wait(state, 1);
    expect(state.goals).toEqual({ p1: 0, p2: 1 });
    expect(state.events).toContain("goal");
    expect(state.pause).toBe(PAUSE_TICKS);
    expect(state.receiver).toBe("p1");
    const frozen = wait(state, 30);
    expect(frozen.clock).toBe(state.clock);
    expect(clock - state.clock).toBe(1);
    expect(frozen.ball).toEqual(state.ball);
    const restarted = wait(state, PAUSE_TICKS);
    expect(restarted.pause).toBe(0);
    expect(restarted.events).toContain("whistle");
    expect(restarted.ball.x).toBe(CENTER_X);
    expect(restarted.ball.y).toBe(CENTER_Y);
    expect(restarted.ball.vy).toBeGreaterThan(9);
    expect(restarted.teams.p1.field.y).toBeGreaterThan(CENTER_Y);
    expect(restarted.goals).toEqual({ p1: 0, p2: 1 });
  });

  it("scores for seat 1 in the top goal and serves toward seat 2", () => {
    const state = wait(withBall(fresh(), { x: CENTER_X, y: -BALL_RADIUS - 0.5, vy: 0 }), 1);
    expect(state.goals).toEqual({ p1: 1, p2: 0 });
    expect(state.receiver).toBe("p2");
    expect(core.score?.(state)).toEqual({ p1: 1, p2: 0 });
    const next = wait(state, PAUSE_TICKS);
    expect(next.ball.vy).toBeLessThan(-9);
  });

  it("rolls a shot into the net and keeps it there", () => {
    let state = nearBottomGoal();
    state = withField(state, "p1", { x: 15, y: 150 });
    state = wait(state, 14);
    expect(state.goals.p2).toBe(1);
    expect(state.ball.y).toBeGreaterThan(PITCH_HEIGHT);
    expect(state.ball.y).toBeLessThanOrEqual(PITCH_HEIGHT + 8);
  });

  it("gives the match to the leader when the 90 s end", () => {
    const end = (goals: { p1: number; p2: number }): SoccerState => ({
      ...withBall(fresh(), { x: 50, y: 90 }),
      clock: 1,
      goals,
    });
    expect(core.outcome(wait(end({ p1: 2, p2: 1 }), 1))).toEqual({ winner: "p1" });
    expect(core.outcome(wait(end({ p1: 0, p2: 3 }), 1))).toEqual({ winner: "p2" });
    expect(core.outcome(wait({ ...end({ p1: 0, p2: 0 }), clock: 5 }, 1))).toBeNull();
  });

  it("plays a golden goal when level, which the next goal wins", () => {
    const level: SoccerState = {
      ...withBall(fresh(), { x: 50, y: 90 }),
      clock: 1,
      goals: { p1: 1, p2: 1 },
    };
    const extra = wait(level, 1);
    expect(extra.overtime).toBe(true);
    expect(extra.clock).toBe(OVERTIME_TICKS);
    expect(extra.winner).toBeNull();
    const golden = wait(withBall(extra, { x: CENTER_X, y: -BALL_RADIUS - 0.5 }), 1);
    expect(golden.winner).toBe("p1");
    expect(core.outcome(golden)).toEqual({ winner: "p1" });
    expect(core.actor(golden)).toBeNull();
    const after = wait(golden, 3);
    expect(after.goals).toEqual(golden.goals);
    expect(after.events).toEqual([]);
  });

  it("draws when the golden goal does not come", () => {
    const state: SoccerState = {
      ...withBall(fresh(), { x: 50, y: 90 }),
      clock: 1,
      overtime: true,
      goals: { p1: 2, p2: 2 },
    };
    expect(core.outcome(wait(state, 1))).toEqual({ winner: "draw" });
  });
});

describe("108 Mini Soccer views", () => {
  it("gives each seat the pitch in its own frame, own goal at the bottom", () => {
    let state = withBall(fresh(), { x: 30, y: 60, vx: 10, vy: -20 });
    state = { ...state, goals: { p1: 2, p2: 1 } };
    const one = core.view(state, "p1");
    const two = core.view(state, "p2");
    expect(one.ball).toEqual(state.ball);
    expect(two.ball).toEqual({ x: 70, y: PITCH_HEIGHT - 60, vx: -10, vy: 20 });
    expect(one.own.field).toEqual(state.teams.p1.field);
    expect(two.own.field.y).toBeGreaterThan(CENTER_Y);
    expect(two.rival.field.y).toBeLessThan(CENTER_Y);
    expect(one.goals).toEqual({ own: 2, rival: 1 });
    expect(two.goals).toEqual({ own: 1, rival: 2 });
    expect(one.timeLeft).toBe(90);
    expect(one.paused).toBe(false);
    expect(one.ended).toBe(false);
    expect(one.overtime).toBe(false);
    expect(two.you).toBe("p2");
  });
});

describe("108 Mini Soccer inside a match", () => {
  it("runs through the match runner to a decided match", () => {
    const runner = createMatchRunner({ core, seed: 3, mode: "friend", makeRng });
    runner.begin();
    for (let i = 0; i < 300; i += 1) runner.tick();
    expect(runner.state().match.phase).toBe("playing");
    expect(runner.submit("p1", steer("p1", 0, 1))).toBe(true);
    expect(runner.submit("p1", steer("p2", 0, 1))).toBe(false);
    for (let i = 0; i < MATCH_TICKS + OVERTIME_TICKS + 2000; i += 1) {
      if (runner.state().match.phase === "match-end") break;
      runner.tick();
    }
    expect(runner.state().match.phase).toBe("match-end");
  });
});
