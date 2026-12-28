import { describe, expect, it } from "vitest";
import {
  BALL_MAX_SPEED,
  DASH_COOLDOWN_TICKS,
  DASH_TICKS,
  DRAW_BAND,
  NUDGE_SPEED,
  NUDGE_TICK,
  ROUND_TICKS,
  SWIMMER_SPEED,
} from "./constants";
import { toSeat, turn } from "./frame";
import { fresh, makeRng, place, send, stick, wait, withBall } from "./helpers.testkit";
import { core, metadata } from "./index";
import { clockResult } from "./rules";
import { dashHeading, keepInside } from "./swim";

describe("111 beach ball: setup", () => {
  it("starts the ball at rest in the middle and the swimmers at their ends", () => {
    const state = fresh();
    expect(state.ball).toEqual({ x: 50, y: 80, vx: 0, vy: 0 });
    expect(state.swimmers.p1).toMatchObject({ x: 50, y: 130, vx: 0, vy: 0, cooldown: 0 });
    expect(state.swimmers.p2).toMatchObject({ x: 50, y: 30, vx: 0, vy: 0, cooldown: 0 });
    expect(state.result).toBeNull();
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
  });

  it("describes the match: first to 3 goals, at most 5 rounds, real time, physics archetype", () => {
    expect(core.id).toBe("111-beach-ball");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 3, maxRounds: 5 });
    expect(core.bot).toBeDefined();
    expect(metadata).toEqual({
      id: 111,
      slug: "beach-ball",
      name: "Otter Splash",
      arch: "RP",
      minTouchPoints: 2,
      hasBot: true,
    });
  });

  it("is deterministic: the same seed and inputs give the same round", () => {
    expect(fresh(5)).toEqual(fresh(5));
    expect(fresh(5).nudge).not.toEqual(fresh(6).nudge);
    const play = () => wait(stick(stick(fresh(5), "p1", 0.5, 1), "p2", -1, 0.2), 400);
    expect(play()).toEqual(play());
  });

  it("nudges the ball at one second by 8 units per second toward the seat that starts under pressure", () => {
    for (const seat of ["p1", "p2"] as const) {
      const state = fresh(3, seat);
      expect(Math.hypot(state.nudge.x, state.nudge.y)).toBeCloseTo(NUDGE_SPEED, 9);
      expect(Math.sign(state.nudge.y)).toBe(seat === "p1" ? 1 : -1);
      const before = wait(state, NUDGE_TICK - 1);
      expect(before.ball.vx).toBe(0);
      expect(before.ball.vy).toBe(0);
      const after = wait(before, 1);
      expect(Math.sign(after.ball.vy)).toBe(seat === "p1" ? 1 : -1);
      expect(Math.hypot(after.ball.vx, after.ball.vy)).toBeGreaterThan(6);
    }
  });
});

describe("111 beach ball: inputs", () => {
  it("turns a stick into the world frame: seat 2 sits half a turn round", () => {
    expect(stick(fresh(), "p1", 0, 1).swimmers.p1.stick).toEqual({ x: 0, y: -1 });
    expect(stick(fresh(), "p2", 1, 0).swimmers.p2.stick).toEqual({ x: -1, y: 0 });
    expect(stick(fresh(), "p2", 0, 1).swimmers.p2.stick).toEqual({ x: -0, y: 1 });
    const long = stick(fresh(), "p1", 5, 5).swimmers.p1.stick;
    expect(Math.hypot(long.x, long.y)).toBeCloseTo(1, 9);
    expect(stick(fresh(), "p1", -9, 0).swimmers.p1.stick).toEqual({ x: -1, y: -0 });
  });

  it("releases a stick", () => {
    const held = stick(fresh(), "p1", 1, 0);
    expect(send(held, "p1", { type: "release" }).swimmers.p1.stick).toEqual({ x: 0, y: 0 });
  });

  it("does not change the state it was given", () => {
    const state = fresh();
    const frozen = JSON.stringify(state);
    stick(state, "p1", 1, 1);
    send(state, "p2", { type: "dash" });
    wait(state, 5);
    expect(JSON.stringify(state)).toBe(frozen);
  });

  it("rejects bad input, input for the other seat and input once a goal is scored", () => {
    const state = fresh();
    const bad: unknown[] = [
      null,
      undefined,
      "dash",
      {},
      { type: "steer", x: Number.NaN, y: 0 },
      { type: "steer", x: 0, y: Number.POSITIVE_INFINITY },
      { type: "steer", x: "1", y: 0 },
      { type: "kick" },
      { type: "dash", seat: "p3" },
    ];
    for (const action of bad) expect(core.isLegal(state, "p1", action as never)).toBe(false);
    expect(core.isLegal(state, "p1", { type: "dash", seat: "p2" })).toBe(false);
    expect(core.isLegal(state, "p2", { type: "dash", seat: "p2" })).toBe(true);
    expect(core.isLegal(state, "p3" as never, { type: "release" })).toBe(false);
    expect(() =>
      core.apply(state, "p1", { type: "steer", x: Number.NaN, y: 0 }, { rng: makeRng(1) }),
    ).toThrow(/cannot send steer/);
    const done = { ...state, result: "p1" as const };
    expect(core.isLegal(done, "p1", { type: "release" })).toBe(false);
    expect(core.actor(done)).toBeNull();
  });
});

describe("111 beach ball: the swimmers", () => {
  it("accelerates at 120 units per second squared up to 36", () => {
    const one = wait(stick(fresh(), "p1", 0, 1), 1);
    expect(one.swimmers.p1.vy).toBeCloseTo(-2, 9);
    const full = wait(stick(fresh(), "p1", 0, 1), 18);
    expect(full.swimmers.p1.vy).toBeCloseTo(-SWIMMER_SPEED, 9);
    const diagonal = wait(stick(fresh(), "p1", 1, 1), 30);
    expect(Math.hypot(diagonal.swimmers.p1.vx, diagonal.swimmers.p1.vy)).toBeCloseTo(
      SWIMMER_SPEED,
      5,
    );
    const stopped = wait(send(full, "p1", { type: "release" }), 18);
    expect(stopped.swimmers.p1.vy).toBeCloseTo(0, 9);
  });

  it("keeps each swimmer in its own half and inside the pool", () => {
    let state = stick(stick(fresh(), "p1", 0, 1), "p2", 0, 1);
    state = wait(state, 300);
    expect(state.swimmers.p1.y).toBeCloseTo(84, 9);
    expect(state.swimmers.p2.y).toBeCloseTo(76, 9);
    expect(state.swimmers.p1.vy).toBe(0);
    state = wait(stick(stick(state, "p1", 1, -1), "p2", 1, -1), 300);
    expect(state.swimmers.p1.y).toBeCloseTo(153, 9);
    expect(state.swimmers.p1.x).toBeCloseTo(93, 9);
    expect(state.swimmers.p2.y).toBeCloseTo(7, 9);
    expect(state.swimmers.p2.x).toBeCloseTo(7, 9);
  });

  it("drops only the speed that pushes against a boundary", () => {
    const pushed = keepInside("p1", { x: 3, y: 120, vx: -10, vy: 5 });
    expect(pushed).toEqual({ x: 7, y: 120, vx: 0, vy: 5 });
    expect(keepInside("p1", { x: 3, y: 120, vx: 10, vy: 5 }).vx).toBe(10);
  });

  it("dashes at twice the speed along the heading for 0.25 s, then cools down for 1.2 s", () => {
    const running = wait(stick(fresh(), "p1", 1, 0), 18);
    const dashing = send(running, "p1", { type: "dash" });
    expect(dashing.swimmers.p1.cooldown).toBe(DASH_TICKS + DASH_COOLDOWN_TICKS);
    expect(dashing.events).toContain("dash");
    expect(core.isLegal(dashing, "p1", { type: "dash" })).toBe(false);
    const burst = wait(dashing, 5);
    expect(burst.swimmers.p1.vx).toBeCloseTo(SWIMMER_SPEED * 2, 9);
    expect(burst.swimmers.p1.vy).toBeCloseTo(0, 9);
    const over = wait(dashing, DASH_TICKS + 1);
    expect(over.swimmers.p1.dashLeft).toBe(0);
    expect(over.swimmers.p1.vx).toBeLessThan(SWIMMER_SPEED * 2);
    expect(wait(dashing, DASH_TICKS + DASH_COOLDOWN_TICKS - 1).swimmers.p1.cooldown).toBe(1);
    expect(
      core.isLegal(wait(dashing, DASH_TICKS + DASH_COOLDOWN_TICKS), "p1", { type: "dash" }),
    ).toBe(true);
  });

  it("dashes straight at the rival's end line when the swimmer is still", () => {
    expect(dashHeading("p1", { x: 0, y: 0, vx: 0, vy: 0 })).toEqual({ x: 0, y: -1 });
    expect(dashHeading("p2", { x: 0, y: 0, vx: 1, vy: 1 })).toEqual({ x: 0, y: 1 });
    const state = wait(send(fresh(), "p2", { type: "dash" }), 4);
    expect(state.swimmers.p2.vy).toBeCloseTo(SWIMMER_SPEED * 2, 9);
    expect(state.swimmers.p2.y).toBeGreaterThan(30);
  });
});

describe("111 beach ball: the ball", () => {
  it("slows with water drag of 0.9 per second", () => {
    const state = wait(withBall(fresh(), 50, 80, 0, 60), 30);
    const speed = Math.hypot(state.ball.vx, state.ball.vy);
    expect(speed).toBeGreaterThan(60 * Math.exp(-0.9 * 0.5) - 2);
    expect(speed).toBeLessThan(60 * Math.exp(-0.9 * 0.5) + 2);
  });

  it("bounces off the side walls with restitution 0.85", () => {
    let state = withBall(fresh(), 80, 80, 40, 0);
    let before = 0;
    for (let i = 0; i < 120 && state.ball.vx >= 0; i += 1) {
      before = state.ball.vx;
      state = wait(state, 1);
    }
    expect(state.ball.vx).toBeLessThan(0);
    expect(Math.abs(state.ball.vx)).toBeCloseTo(before * 0.85, 0);
    expect(state.ball.x).toBeLessThanOrEqual(92 + 1e-6);
  });

  it("keeps a ball that is squeezed against a wall inside the pool", () => {
    const squeezed = wait(withBall(fresh(), 4, 80, -20, 0), 2);
    expect(squeezed.ball.x).toBeGreaterThanOrEqual(8 - 1e-6);
    const other = wait(withBall(fresh(), 97, 80, 20, 0), 2);
    expect(other.ball.x).toBeLessThanOrEqual(92 + 1e-6);
  });

  it("sends a resting ball off at about 60 when a swimmer at full speed runs into it", () => {
    let state = place(withBall(fresh(), 50, 100), "p1", 50, 125);
    state = wait(stick(state, "p1", 0, 1), 40);
    expect(state.ball.vy).toBeLessThan(-45);
    expect(state.ball.vy).toBeGreaterThan(-66);
    expect(state.events).toBeDefined();
  });

  it("sends the ball faster after a dash but never past 90 units per second", () => {
    let state = place(withBall(fresh(), 50, 100), "p1", 50, 125);
    state = wait(send(stick(state, "p1", 0, 1), "p1", { type: "dash" }), 20);
    const speed = Math.hypot(state.ball.vx, state.ball.vy);
    expect(speed).toBeGreaterThan(70);
    expect(speed).toBeLessThanOrEqual(BALL_MAX_SPEED + 1e-6);
  });

  it("reports hits and wall bounces as events", () => {
    const hit = wait(stick(place(withBall(fresh(), 50, 112), "p1", 50, 125), "p1", 0, 1), 6);
    const seen = new Set<string>();
    let state = hit;
    for (let i = 0; i < 20; i += 1) {
      state = wait(state, 1);
      for (const event of state.events) seen.add(event);
    }
    expect(seen.has("hit") || hit.events.includes("hit")).toBe(true);
    expect(wait(withBall(fresh(), 8.5, 80, -50, 0), 1).events).toContain("wall");
  });
});

describe("111 beach ball: goals and the clock", () => {
  it("scores for seat 2 when the ball crosses seat 1's end line", () => {
    const state = wait(withBall(fresh(), 50, 159, 0, 60), 2);
    expect(state.result).toBe("p2");
    expect(state.events).toContain("goal");
    expect(core.outcome(state)).toEqual({ winner: "p2" });
    expect(core.actor(state)).toBeNull();
    expect(wait(state, 5)).toBe(state);
  });

  it("scores for seat 1 when the ball crosses seat 2's end line", () => {
    const state = wait(withBall(fresh(), 30, 1, 0, -60), 2);
    expect(state.result).toBe("p1");
    expect(core.outcome(state)).toEqual({ winner: "p1" });
  });

  it("gives the round to the seat the ball is farther from when the clock runs out", () => {
    expect(clockResult(60)).toBe("p1");
    expect(clockResult(100)).toBe("p2");
    expect(clockResult(80)).toBe("draw");
    expect(clockResult(80 + DRAW_BAND / 2 - 0.01)).toBe("draw");
    expect(clockResult(80 + DRAW_BAND / 2 + 0.01)).toBe("p2");
    const late = { ...withBall(fresh(), 50, 60), tick: ROUND_TICKS - 1 };
    const done = wait(late, 1);
    expect(done.result).toBe("p1");
    expect(done.events).not.toContain("goal");
    expect(wait({ ...withBall(fresh(), 50, 80), tick: ROUND_TICKS - 1 }, 1).result).toBe("draw");
    expect(core.outcome(wait({ ...withBall(fresh(), 50, 80), tick: ROUND_TICKS - 1 }, 1))).toEqual({
      winner: "draw",
    });
  });

  it("lets a round run to 40 s with nobody touching the ball", () => {
    const state = wait(fresh(2), ROUND_TICKS);
    expect(state.result).not.toBeNull();
    expect(state.tick).toBe(ROUND_TICKS);
  });
});

describe("111 beach ball: views", () => {
  it("shows seat 1 the pool as it is and seat 2 the pool turned half a turn", () => {
    const state = stick(place(withBall(fresh(), 30, 50, 5, -7), "p2", 20, 40), "p2", 1, 0);
    const v1 = core.view(state, "p1");
    const v2 = core.view(state, "p2");
    expect(v1.me).toMatchObject({ x: 50, y: 130 });
    expect(v1.ball).toEqual({ x: 30, y: 50, vx: 5, vy: -7 });
    expect(v2.me).toMatchObject({ ...turn({ x: 20, y: 40 }) });
    expect(v2.rival).toMatchObject({ x: 50, y: 30 });
    expect(v2.ball).toEqual({ x: 70, y: 110, vx: -5, vy: 7 });
    expect(v2.stick).toEqual({ x: 1, y: 0 });
    expect(v1.stick).toEqual({ x: 0, y: -0 });
    expect(v2.clockLeft).toBe(ROUND_TICKS);
    expect(toSeat("p1", state.ball)).toBe(state.ball);
  });

  it("shows dash timers and the clock", () => {
    const state = wait(send(fresh(), "p1", { type: "dash" }), 10);
    const v = core.view(state, "p2");
    expect(v.rival.dash).toBe(DASH_TICKS - 10);
    expect(v.rival.cooldown).toBe(DASH_TICKS + DASH_COOLDOWN_TICKS - 10);
    expect(v.me.cooldown).toBe(0);
    expect(v.tick).toBe(10);
    expect(v.clockLeft).toBe(ROUND_TICKS - 10);
    expect(core.view({ ...state, result: "p1" }, "p1").result).toBe("p1");
  });
});
