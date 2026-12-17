import { describe, expect, it } from "vitest";
import { bounceWalls, roll, touchPiece } from "./ball";
import { BALL_MAX_SPEED, BALL_RADIUS, GOAL_LEFT, GOAL_RIGHT, PITCH_HEIGHT } from "./constants";
import { WALLS } from "./field";
import { moverFromWorld, moverToWorld, stickToWorld } from "./frame";
import { collideKeeper, collidePlayers, moveField, moveKeeper, steerVelocity } from "./motion";
import type { Mover } from "./types";

const at = (x: number, y: number, vx = 0, vy = 0): Mover => ({ x, y, vx, vy });

describe("108 Mini Soccer frames", () => {
  it("turns a mover half a turn and back", () => {
    const mover = at(30, 40, 5, -6);
    const turned = moverToWorld("p2", mover);
    expect(turned).toEqual({ x: 70, y: 140, vx: -5, vy: 6 });
    expect(moverFromWorld("p2", turned)).toEqual(mover);
    expect(moverToWorld("p1", mover)).toBe(mover);
  });

  it("points a forward stick at the rival goal for either seat", () => {
    expect(stickToWorld("p1", 0.3, 1)).toEqual({ x: 0.3, y: -1 });
    expect(stickToWorld("p2", 0.3, 1)).toEqual({ x: -0.3, y: 1 });
  });

  it("has walls closing the pitch except the two mouths", () => {
    const onLine = WALLS.filter((w) => w.ay === PITCH_HEIGHT && w.by === PITCH_HEIGHT);
    expect(onLine.map((w) => [w.ax, w.bx])).toEqual([
      [0, GOAL_LEFT],
      [GOAL_RIGHT, 100],
    ]);
  });
});

describe("108 Mini Soccer movement", () => {
  it("accelerates toward the stick's speed and brakes to a halt", () => {
    const from = steerVelocity(at(50, 50), 1, 0);
    expect(from.vx).toBeCloseTo(260 / 60, 6);
    const fast = steerVelocity(at(50, 50, 52, 0), 1, 0);
    expect(fast.vx).toBeCloseTo(52, 6);
    const braked = steerVelocity(at(50, 50, 2, 0), 0, 0);
    expect(braked.vx).toBe(0);
    const still = at(50, 50);
    expect(steerVelocity(still, 0, 0)).toBe(still);
    const half = steerVelocity(at(50, 50, 30, 40), 0, 0);
    expect(Math.hypot(half.vx, half.vy)).toBeCloseTo(50 - 3, 6);
  });

  it("stops a field player at the pitch edge and drops the speed into it", () => {
    const wall = moveField(at(7.01, 50, -60, 5));
    expect(wall.x).toBe(7);
    expect(wall.vx).toBe(0);
    expect(wall.vy).toBe(5);
    const corner = moveField(at(92.99, 172.99, 60, 60));
    expect(corner).toEqual({ x: 93, y: 173, vx: 0, vy: 0 });
    const free = moveField(at(50, 50, 30, 0));
    expect(free.x).toBeCloseTo(50 + 30 / 180, 9);
  });

  it("moves a keeper toward its target inside the mouth at its top speed", () => {
    const near = moveKeeper(at(50, 174), 52);
    expect(near.vx).toBeCloseTo(38, 6);
    expect(near.x).toBeCloseTo(50 + 38 / 180, 6);
    expect(moveKeeper(at(50, 174), 10).vx).toBeCloseTo(-38, 6);
    const arrived = moveKeeper(at(59.9, 174), 90);
    expect(arrived.x).toBeLessThanOrEqual(60);
    const held = moveKeeper(at(55, 174, 0, 3), 55);
    expect(held.vx).toBe(0);
    expect(held.vy).toBe(0);
  });

  it("pushes players apart and bounces a closing pair", () => {
    const [a, b] = collidePlayers(at(50, 50, 10, 0), at(60, 50, -10, 0));
    expect(b.x - a.x).toBeCloseTo(14, 6);
    expect(a.vx).toBeLessThan(0);
    expect(b.vx).toBeGreaterThan(0);
    const [c, d] = collidePlayers(at(50, 50, -5, 0), at(60, 50, 5, 0));
    expect(c.vx).toBe(-5);
    expect(d.vx).toBe(5);
    expect(d.x - c.x).toBeCloseTo(14, 6);
    const far = at(10, 10);
    expect(collidePlayers(far, at(80, 80))[0]).toBe(far);
    const [e, f] = collidePlayers(at(50, 50), at(50, 50));
    expect(f.y).toBeGreaterThan(e.y);
  });

  it("stops a player at a keeper", () => {
    const keeper = at(50, 174);
    const player = at(50, 165, 0, 40);
    const out = collideKeeper(player, keeper);
    expect(Math.hypot(out.x - keeper.x, out.y - keeper.y)).toBeCloseTo(13, 6);
    expect(out.vy).toBeLessThan(0);
    const away = collideKeeper(at(50, 165, 0, -10), keeper);
    expect(away.vy).toBe(-10);
    const clear = at(10, 100);
    expect(collideKeeper(clear, keeper)).toBe(clear);
    const inside = collideKeeper(at(50, 174), keeper);
    expect(inside.y).toBeGreaterThan(keeper.y);
  });
});

describe("108 Mini Soccer ball physics", () => {
  it("takes a mover's velocity with a bounce and a nudge when struck at speed", () => {
    const runner = at(50, 50, 0, -40);
    const struck = touchPiece(at(50, 41, 0, 0), runner, 7, true);
    expect(struck.hit).toBe(true);
    expect(struck.ball.y).toBeCloseTo(50 - 7 - BALL_RADIUS, 6);
    expect(struck.ball.vy).toBeCloseTo(-40 * 1.6 - 30, 6);
    const dribbled = touchPiece(at(50, 41), at(50, 50, 0, -15), 7, true);
    expect(dribbled.ball.vy).toBeCloseTo(-15 * 1.6, 6);
    const noNudge = touchPiece(at(50, 41), runner, 7, false);
    expect(noNudge.ball.vy).toBeCloseTo(-64, 6);
  });

  it("only pushes the ball out of a piece that is not closing on it", () => {
    const apart = touchPiece(at(50, 41, 0, -30), at(50, 50, 0, 0), 7, true);
    expect(apart.hit).toBe(false);
    expect(apart.ball.y).toBeCloseTo(50 - 10.5, 6);
    expect(apart.ball.vy).toBe(-30);
    const far = at(10, 10);
    expect(touchPiece(far, at(80, 80), 7, true)).toEqual({ ball: far, hit: false });
    const centred = touchPiece(at(50, 50), at(50, 50), 7, false);
    expect(centred.ball.y).toBeCloseTo(50 - 10.5, 6);
  });

  it("bounces off a side wall and stays in the net pocket", () => {
    const hit = bounceWalls(at(2, 80, -50, 10));
    expect(hit.hit).toBe(true);
    expect(hit.ball.x).toBeCloseTo(BALL_RADIUS, 6);
    expect(hit.ball.vx).toBeCloseTo(35, 6);
    expect(hit.ball.vy).toBe(10);
    const grazing = bounceWalls(at(2, 80, 50, 10));
    expect(grazing.hit).toBe(false);
    expect(grazing.ball.vx).toBe(50);
    const open = at(50, PITCH_HEIGHT - 2, 0, 30);
    expect(bounceWalls(open)).toEqual({ ball: open, hit: false });
    const net = bounceWalls(at(50, PITCH_HEIGHT + 6.5, 0, 30));
    expect(net.hit).toBe(true);
    expect(net.ball.y).toBeCloseTo(PITCH_HEIGHT + 8 - BALL_RADIUS, 6);
    const post = bounceWalls(at(GOAL_LEFT - 1, PITCH_HEIGHT - 0.5, 0, 20));
    expect(post.hit).toBe(true);
    // A centre exactly on a wall has no side to be pushed to; it is left for the next step.
    const onTheLine = at(10, 0, 0, 0);
    expect(bounceWalls(onTheLine)).toEqual({ ball: onTheLine, hit: false });
  });

  it("rolls with a steady slowdown, a stop below 2 units a second and a speed cap", () => {
    expect(roll(at(50, 50, 24, 0)).vx).toBeCloseTo(24 - 0.4, 6);
    expect(roll(at(50, 50, 1.5, 0))).toEqual(at(50, 50));
    expect(roll(at(50, 50, 2.2, 0))).toEqual(at(50, 50));
    expect(Math.hypot(roll(at(50, 50, 400, 0)).vx, 0)).toBeLessThanOrEqual(BALL_MAX_SPEED);
  });
});
