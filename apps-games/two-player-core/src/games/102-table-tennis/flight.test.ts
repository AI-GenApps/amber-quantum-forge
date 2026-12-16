import { describe, expect, it } from "vitest";
import { MAX_BALL_SPEED, MIN_BALL_SPEED, SPIN_MAX, TABLE_WIDTH } from "./constants";
import { ballAtY, clamp, endCrossing, flyBall, returnSpeed, spinFromSwing } from "./flight";
import { ballFromWorld, fromWorld, toWorld, velocityFromWorld } from "./frame";

const ball = { x: 50, y: 100, vx: 0, vy: -80, spin: 0 };

describe("102 Table Tennis flight", () => {
  it("flies straight with no spin and keeps its speed", () => {
    const next = flyBall(ball);
    expect(next.x).toBeCloseTo(50);
    expect(next.y).toBeCloseTo(100 - 80 / 60);
    expect(Math.hypot(next.vx, next.vy)).toBeCloseTo(80);
    expect(next.spin).toBe(0);
  });

  it("turns its heading by 55 degrees a second at full spin and fades the spin by 0.8 a second", () => {
    let current = { ...ball, spin: 1 };
    for (let i = 0; i < 60; i += 1) current = flyBall(current);
    expect(current.spin).toBeCloseTo(0.8, 3);
    const heading = Math.atan2(current.vy, current.vx) - Math.atan2(ball.vy, ball.vx);
    const expected = (((55 * Math.PI) / 180) * (1 - 0.8)) / -Math.log(0.8);
    expect(heading).toBeCloseTo(expected, 1);
    expect(Math.hypot(current.vx, current.vy)).toBeCloseTo(80);
    const opposite = flyBall({ ...ball, spin: -1 });
    expect(opposite.vx).toBeLessThan(0);
    expect(flyBall({ ...ball, spin: 1 }).vx).toBeGreaterThan(0);
  });

  it("flies part of a step for the moment of a hit", () => {
    const half = flyBall(ball, 0.5);
    expect(half.y).toBeCloseTo(100 - 40 / 60);
  });

  it("finds where the ball reaches a line, going either way, and gives up when it never does", () => {
    const up = ballAtY(ball, 20);
    expect(up?.ball.y).toBeCloseTo(20, 0);
    expect(up?.steps).toBeGreaterThanOrEqual(60);
    expect(up?.steps).toBeLessThanOrEqual(61);
    const down = ballAtY({ ...ball, vy: 80 }, 140);
    expect(down?.ball.y).toBeCloseTo(140, 0);
    expect(ballAtY({ ...ball, vy: 80 }, 20)).toBeNull();
    expect(ballAtY({ ...ball, vy: -1 }, 20, 5)).toBeNull();
    expect(ballAtY(ball, 100)).toBeDefined();
  });

  it("finds where a ball crosses the end line, or null when it leaves by a side", () => {
    const straight = endCrossing(ball);
    expect(straight?.x).toBeCloseTo(50);
    expect(straight?.steps).toBeGreaterThanOrEqual(75);
    expect(straight?.steps).toBeLessThanOrEqual(76);
    expect(endCrossing({ ...ball, vx: 80, vy: -20 })).toBeNull();
    expect(endCrossing({ ...ball, vy: 0 })).toBeNull();
    const curved = endCrossing({ ...ball, spin: 0.3 });
    expect(curved?.x).toBeGreaterThan(50);
    expect(curved?.x).toBeLessThan(TABLE_WIDTH);
  });

  it("returns at the ball's own speed plus the racket's push, clamped to 70 to 130", () => {
    expect(returnSpeed(100, 0, 0)).toBe(100);
    expect(returnSpeed(100, 20, 0)).toBeCloseTo(112);
    expect(returnSpeed(100, -50, 0)).toBe(100);
    expect(returnSpeed(10, 0, 0)).toBe(MIN_BALL_SPEED);
    expect(returnSpeed(125, 100, 0)).toBe(MAX_BALL_SPEED);
    expect(returnSpeed(100, 0, 12)).toBe(100);
    expect(returnSpeed(100, 0, 13)).toBeCloseTo(105);
    expect(returnSpeed(128, 0, 20)).toBe(MAX_BALL_SPEED);
  });

  it("adds 0.02 spin per unit of sideways racket speed, up to 1 either way", () => {
    expect(spinFromSwing(0, 25)).toBeCloseTo(0.5);
    expect(spinFromSwing(0.2, -25)).toBeCloseTo(-0.3);
    expect(spinFromSwing(0.9, 100)).toBe(SPIN_MAX);
    expect(spinFromSwing(-0.9, -100)).toBe(-SPIN_MAX);
    expect(clamp(5, 0, 3)).toBe(3);
  });

  it("turns the table half a turn for seat 2 and not at all for seat 1", () => {
    expect(toWorld("p1", { x: 10, y: 20 })).toEqual({ x: 10, y: 20 });
    expect(toWorld("p2", { x: 10, y: 20 })).toEqual({ x: 90, y: 140 });
    expect(fromWorld("p2", toWorld("p2", { x: 33, y: 44 }))).toEqual({ x: 33, y: 44 });
    expect(velocityFromWorld("p2", { vx: 3, vy: -4 })).toEqual({ vx: -3, vy: 4 });
    expect(velocityFromWorld("p1", { vx: 3, vy: -4 })).toEqual({ vx: 3, vy: -4 });
    expect(ballFromWorld("p2", { x: 10, y: 20, vx: 1, vy: 2, spin: 0.4 })).toEqual({
      x: 90,
      y: 140,
      vx: -1,
      vy: -2,
      spin: 0.4,
    });
  });
});
