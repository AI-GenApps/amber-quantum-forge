import { describe, expect, it } from "vitest";
import { advanceBall, keepMoving, serveSpot } from "./ball";
import {
  BALL_MAX_SPEED,
  BALL_MIN_SPEED,
  BALL_RADIUS,
  DRAIN_Y,
  FLIPPER_LENGTH,
  FLIPPER_TIP_X,
  TABLE_HEIGHT,
  TABLE_WIDTH,
} from "./constants";
import { ownFlipper, WALLS, worldFlipper } from "./table";
import type { Ball } from "./types";

const ball = (patch: Partial<Ball>): Ball => ({ x: 50, y: 95, vx: 0, vy: 0, ...patch });

const fly = (start: Ball, steps: number): Ball => {
  let current = start;
  for (let i = 0; i < steps; i += 1) current = advanceBall(current).ball;
  return current;
};

describe("106 Pinball Duel table", () => {
  it("is symmetric under a half turn", () => {
    const turned = WALLS.map((w) => ({
      ax: TABLE_WIDTH - w.ax,
      ay: TABLE_HEIGHT - w.ay,
      bx: TABLE_WIDTH - w.bx,
      by: TABLE_HEIGHT - w.by,
    }));
    const key = (w: { ax: number; ay: number; bx: number; by: number }) =>
      [w.ax, w.ay, w.bx, w.by].map((n) => n.toFixed(6)).join(",");
    const own = new Set(
      WALLS.flatMap((w) => [key(w), key({ ax: w.bx, ay: w.by, bx: w.ax, by: w.ay })]),
    );
    for (const wall of turned) expect(own.has(key(wall))).toBe(true);
  });

  it("rests the flipper tips 22 units apart and swings each 50 degrees", () => {
    const left = ownFlipper("left", 0);
    const right = ownFlipper("right", 0);
    expect(left.tx).toBeCloseTo(FLIPPER_TIP_X, 6);
    expect(right.tx - left.tx).toBeCloseTo(22, 6);
    expect(left.ty).toBeCloseTo(DRAIN_Y, 6);
    expect(Math.hypot(left.tx - left.px, left.ty - left.py)).toBeCloseTo(FLIPPER_LENGTH, 6);
    const up = ownFlipper("left", 1);
    expect(up.ty).toBeLessThan(left.py);
    expect(up.tx).toBeCloseTo(left.tx, 6);
    expect(worldFlipper("p1", "left", 0.4)).toEqual({
      px: ownFlipper("left", 0.4).px,
      py: ownFlipper("left", 0.4).py,
      tx: ownFlipper("left", 0.4).tx,
      ty: ownFlipper("left", 0.4).ty,
    });
    const top = worldFlipper("p2", "left", 0);
    expect(top.px).toBeCloseTo(TABLE_WIDTH - left.px, 6);
    expect(top.py).toBeCloseTo(TABLE_HEIGHT - left.py, 6);
  });
});

describe("106 Pinball Duel ball", () => {
  it("bounces off a side wall keeping 85 percent of its speed", () => {
    let current = ball({ x: 6, y: 100, vx: -60, vy: 0 });
    let events: readonly string[] = [];
    for (let i = 0; i < 20 && current.vx <= 0; i += 1) {
      const next = advanceBall(current);
      current = next.ball;
      events = next.events.length > 0 ? next.events : events;
    }
    expect(events).toContain("wall");
    expect(current.vx).toBeCloseTo(60 * 0.85, 3);
    expect(current.x).toBeGreaterThanOrEqual(BALL_RADIUS - 1e-6);
  });

  it("is kicked harder by a post", () => {
    let current = ball({ x: 50, y: 82, vx: 0, vy: 60 });
    let posts: readonly number[] = [];
    for (let i = 0; i < 20 && current.vy > 0; i += 1) {
      const next = advanceBall(current);
      current = next.ball;
      if (next.posts.length > 0) posts = next.posts;
    }
    expect(posts).toEqual([0]);
    expect(current.vy).toBeCloseTo(-60 * 1.1, 3);
  });

  it("caps the speed at 170 units a second", () => {
    const next = advanceBall(ball({ x: 50, y: 60, vx: 900, vy: 900 })).ball;
    expect(Math.hypot(next.vx, next.vy)).toBeLessThanOrEqual(BALL_MAX_SPEED + 1e-6);
  });

  it("takes the speed of a rising flipper's tip on contact", () => {
    const rest = ownFlipper("left", 0);
    const spot = ownFlipper("left", 0.4);
    const sweep = [{ seat: "p1", side: "left", from: 0.4, to: 0.6 }] as const;
    const start = ball({ x: spot.tx - 2, y: spot.ty - BALL_RADIUS - 1.5, vx: 0, vy: 0 });
    const hit = advanceBall(start, sweep);
    expect(hit.events).toContain("flipper");
    expect(hit.ball.vy).toBeLessThan(-20);
    expect(rest.ty).toBeGreaterThan(spot.ty);
  });

  it("lets a ball through the gap between the resting tips but not past a flipper", () => {
    const through = fly(ball({ x: 50, y: 150, vx: 0, vy: 80 }), 40);
    expect(through.y).toBeGreaterThan(DRAIN_Y);
    const resting = [
      { seat: "p1", side: "left", from: 0, to: 0 },
      { seat: "p1", side: "right", from: 0, to: 0 },
    ] as const;
    let current = ball({ x: 30, y: 150, vx: 0, vy: 80 });
    for (let i = 0; i < 60; i += 1) current = advanceBall(current, resting).ball;
    expect(current.y).toBeLessThan(DRAIN_Y);
    expect(current.vy).toBeLessThan(0);
  });

  it("stays on the table whatever the heading", () => {
    for (let k = 0; k < 24; k += 1) {
      const heading = (k * Math.PI) / 12 + 0.1;
      let current = ball({
        x: 50,
        y: 60,
        vx: Math.cos(heading) * 120,
        vy: Math.sin(heading) * 120,
      });
      for (let i = 0; i < 400; i += 1) {
        current = advanceBall(current).ball;
        if (current.y > DRAIN_Y || current.y < TABLE_HEIGHT - DRAIN_Y) break;
        expect(current.x).toBeGreaterThan(0);
        expect(current.x).toBeLessThan(TABLE_WIDTH);
      }
    }
  });

  it("keeps a slow ball crawling along its heading and starts a stopped one", () => {
    const fast = ball({ vx: 50, vy: 0 });
    expect(keepMoving(fast)).toBe(fast);
    const slow = keepMoving(ball({ vx: 3, vy: 4 }));
    expect(Math.hypot(slow.vx, slow.vy)).toBeCloseTo(BALL_MIN_SPEED, 6);
    expect(slow.vx / slow.vy).toBeCloseTo(0.75, 6);
    expect(keepMoving(ball({ y: 60 })).vy).toBe(BALL_MIN_SPEED);
    expect(keepMoving(ball({ y: 130 })).vy).toBe(-BALL_MIN_SPEED);
  });

  it("serves toward the seat that conceded, gently", () => {
    const toOne = serveSpot("p1", 0.5);
    const toTwo = serveSpot("p2", -0.5);
    expect(toOne.vy).toBeGreaterThan(0);
    expect(toTwo.vy).toBeLessThan(0);
    expect(toOne.vx).toBeGreaterThan(0);
    expect(Math.hypot(toOne.vx, toOne.vy)).toBeCloseTo(40, 6);
    expect(toOne.ball.y).toBeGreaterThan(95);
    expect(toTwo.ball.y).toBeLessThan(95);
    expect(toOne.ball.vx).toBe(0);
  });
});
