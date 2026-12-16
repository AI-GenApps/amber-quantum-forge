import { describe, expect, it } from "vitest";
import { BALL_R } from "./constants";
import { ball, fresh, layout, makeRng } from "./helpers.testkit";
import { type Ball, core } from "./index";
import {
  allAtRest,
  isFreeSpot,
  nearestFreeSpot,
  rayHit,
  speedOf,
  stepBalls,
  stopAll,
} from "./table";

const rng = makeRng(1);
const make = (id: number, x: number, y: number, vx = 0, vy = 0): Ball => ({
  id,
  x,
  y,
  vx,
  vy,
  potted: false,
});

const roll = (balls: Ball[], steps: number) => {
  let current = balls;
  const events: ReturnType<typeof stepBalls>["events"] = [];
  for (let i = 0; i < steps; i += 1) {
    const next = stepBalls(current, rng);
    current = next.balls;
    events.push(...next.events);
  }
  return { balls: current, events };
};

describe("36 pool 8: the table", () => {
  it("a rolling ball slows down and stops", () => {
    const { balls } = roll([make(0, 50, 100, 0, -60)], 600);
    expect(allAtRest(balls)).toBe(true);
    expect(balls[0]?.y).toBeLessThan(100);
    expect(balls[0]?.y).toBeGreaterThan(BALL_R);
  });

  it("slows by about 16 units per second squared", () => {
    const { balls } = roll([make(0, 50, 150, 0, -100)], 60);
    const speed = speedOf(balls[0] as Ball);
    expect(speed).toBeGreaterThan(80);
    expect(speed).toBeLessThan(88);
  });

  it("reports the cue ball touching a ball, then a cushion", () => {
    const { events } = roll([make(0, 50, 60, 0, -150), make(1, 50, 40), make(9, 20, 100)], 60);
    expect(events.find((e) => e.kind === "contact")).toEqual({ kind: "contact", a: 0, b: 1 });
    expect(events.some((e) => e.kind === "cushion")).toBe(true);
  });

  it("gives back 75% of the speed at a cushion", () => {
    const { balls, events } = roll([make(0, 50, 30, 0, -100)], 24);
    expect(events.some((e) => e.kind === "cushion")).toBe(true);
    const speed = speedOf(balls[0] as Ball);
    expect(speed).toBeGreaterThan(55);
    expect(speed).toBeLessThan(74);
    expect((balls[0] as Ball).vy).toBeGreaterThan(0);
  });

  it("passes on most of the speed ball to ball (restitution 0.95)", () => {
    const { balls } = roll([make(0, 50, 100, 0, -100), make(1, 50, 90)], 4);
    const hit = balls.find((b) => b.id === 1) as Ball;
    expect(hit.vy).toBeLessThan(-90);
  });

  it("potting needs the ball to cross a pocket, sides and corners", () => {
    const corner = roll([make(1, 20, 20, -80, -80)], 30);
    expect(corner.events).toContainEqual({ kind: "pot", ball: 1 });
    expect(corner.balls[0]?.potted).toBe(true);
    const side = roll([make(1, 30, 95, -80, 0)], 30);
    expect(side.events).toContainEqual({ kind: "pot", ball: 1 });
    const miss = roll([make(1, 30, 60, -80, 0)], 30);
    expect(miss.balls[0]?.potted).toBe(false);
  });

  it("a fast ball cannot skip over a pocket between two steps", () => {
    const fast = roll([make(1, 12, 12, -190, -190)], 6);
    expect(fast.balls[0]?.potted).toBe(true);
  });

  it("leaves potted balls out of the world", () => {
    const potted: Ball = { id: 3, x: 0, y: 0, vx: 0, vy: 0, potted: true };
    const next = stepBalls([potted, make(0, 50, 50)], rng);
    expect(next.balls[0]).toBe(potted);
  });

  it("stopAll and allAtRest ignore potted balls", () => {
    const moving = [make(0, 50, 50, 30, 0), { ...make(1, 0, 0, 30, 0), potted: true }];
    expect(allAtRest(moving)).toBe(false);
    expect(allAtRest(stopAll(moving))).toBe(true);
    expect(allAtRest([{ ...make(1, 0, 0, 30, 0), potted: true }])).toBe(true);
  });

  it("is deterministic and keeps balls on the table", () => {
    const start = [make(0, 50, 100, 120, -200), make(1, 50, 60), make(2, 40, 70)];
    expect(roll(start, 300)).toEqual(roll(start, 300));
    for (const b of roll(start, 300).balls) {
      expect(b.x).toBeGreaterThanOrEqual(BALL_R);
      expect(b.x).toBeLessThanOrEqual(100 - BALL_R);
    }
  });
});

describe("36 pool 8: free spots and rays", () => {
  const balls = [make(0, 50, 100), make(1, 50, 60), make(2, 20, 20)];

  it("tells a free spot from a blocked one", () => {
    expect(isFreeSpot(balls, 80, 100)).toBe(true);
    expect(isFreeSpot(balls, 52, 61)).toBe(false);
    expect(isFreeSpot(balls, 50, 100)).toBe(true);
    expect(isFreeSpot(balls, 1, 100)).toBe(false);
    expect(isFreeSpot(balls, 4, 4)).toBe(false);
    expect(isFreeSpot([{ ...make(1, 80, 100), potted: true }], 80, 100)).toBe(true);
  });

  it("finds the nearest free spot, or the spot itself when it is free", () => {
    expect(nearestFreeSpot(balls, 80, 100)).toEqual({ x: 80, y: 100 });
    const near = nearestFreeSpot(balls, 50, 60);
    expect(isFreeSpot(balls, near.x, near.y)).toBe(true);
    expect(Math.hypot(near.x - 50, near.y - 60)).toBeLessThan(15);
  });

  it("casts a ray to the first ball or to the cushion", () => {
    const ball1 = rayHit(balls, 50, 100, 0, -1);
    expect(ball1.ball).toBe(1);
    expect(ball1.distance).toBeCloseTo(40 - 2 * BALL_R, 6);
    const wall = rayHit(balls, 80, 100, 1, 0);
    expect(wall.ball).toBeNull();
    expect(wall.distance).toBeCloseTo(100 - BALL_R - 80, 6);
    expect(rayHit(balls, 80, 100, 0, 1).distance).toBeCloseTo(190 - BALL_R - 100, 6);
    expect(rayHit(balls, 80, 100, -1, 0).distance).toBeCloseTo(80 - BALL_R, 6);
    expect(rayHit(balls, 80, 100, 0, -1).ball).toBeNull();
    expect(rayHit(balls, 50, 100, 0, 1).ball).toBeNull();
  });
});

describe("36 pool 8: the view", () => {
  it("shows every ball, grouped for the seat, and nothing is hidden", () => {
    const state = fresh(2);
    const v1 = core.view(state, "p1");
    const v2 = core.view(state, "p2");
    expect(v1.balls).toHaveLength(16);
    expect(v1.balls.filter((b) => b.group === "own")).toHaveLength(7);
    expect(
      v2.balls
        .filter((b) => b.group === "own")
        .map((b) => b.id)
        .sort((a, b) => a - b),
    ).toEqual([8, 9, 10, 11, 12, 13, 14]);
    expect(v1.balls.find((b) => b.id === 15)?.group).toBe("black");
    expect(v1.balls.find((b) => b.id === 0)?.group).toBe("cue");
    expect(v1.left).toEqual({ p1: 7, p2: 7 });
    expect(v1.legalFirst).toHaveLength(7);
    expect(v1).toMatchObject({ yourTurn: true, stage: "aim", shotNo: 0 });
    expect(v2.yourTurn).toBe(false);
  });

  it("turns the table for seat 2 and keeps the cue ball on the seat's own side", () => {
    const state = fresh(2);
    const cue1 = core.view(state, "p1").balls.find((b) => b.id === 0);
    const cue2 = core.view(state, "p2").balls.find((b) => b.id === 0);
    expect(cue1).toMatchObject({ x: 50, y: 140 });
    expect(cue2).toMatchObject({ x: 50, y: 50 });
    const own2 = fresh(2, "p2");
    expect(core.view(own2, "p2").balls.find((b) => b.id === 0)).toMatchObject({ x: 50, y: 140 });
  });

  it("gives the aim line only to the seat holding the pull, up to the first ball", () => {
    const state = layout(fresh(), {
      0: { x: 50, y: 140 },
      1: { x: 50, y: 80 },
      8: { x: 30, y: 30 },
    });
    expect(core.view(state, "p1").aim).toBeNull();
    const held = core.apply(state, "p1", { type: "aim", dx: 0, dy: 20 }, { rng });
    const aim = core.view(held, "p1").aim;
    expect(aim).toMatchObject({ dx: 0, dy: 20, power: 0.5, armed: true, contact: 1 });
    expect(aim?.line[0]).toEqual({ x: 50, y: 140 });
    expect(aim?.line[1].y).toBeCloseTo(80 + 2 * BALL_R, 6);
    expect(core.view(held, "p2").aim).toBeNull();
    const toWall = core.apply(state, "p1", { type: "aim", dx: 20, dy: 0 }, { rng });
    expect(core.view(toWall, "p1").aim?.contact).toBeNull();
    expect(core.view(toWall, "p1").aim?.line[1].x).toBeLessThan(50);
  });

  it("shows seat 2 its own pull and line, turned", () => {
    const state = layout(fresh(1, "p2"), {
      0: { x: 50, y: 50 },
      8: { x: 50, y: 110 },
      1: { x: 20, y: 150 },
    });
    const held = core.apply(state, "p2", { type: "aim", dx: 0, dy: 20 }, { rng });
    const aim = core.view(held, "p2").aim;
    expect(aim).toMatchObject({ dx: 0, dy: 20, contact: 8 });
    expect(aim?.line[0]).toEqual({ x: 50, y: 140 });
  });

  it("clamps the aim line to a short reach and shows a zero pull", () => {
    const state = layout(fresh(), { 0: { x: 50, y: 180 }, 1: { x: 20, y: 150 } });
    const held = core.apply(state, "p1", { type: "aim", dx: 0, dy: 20 }, { rng });
    const line = core.view(held, "p1").aim?.line;
    expect(Math.abs((line?.[0].y ?? 0) - (line?.[1].y ?? 0))).toBeLessThanOrEqual(120);
    const zero = core.apply(state, "p1", { type: "aim", dx: 0, dy: 0 }, { rng });
    expect(core.view(zero, "p1").aim).toMatchObject({ armed: false, contact: null });
    expect(ball(state, 0).x).toBe(50);
  });
});
