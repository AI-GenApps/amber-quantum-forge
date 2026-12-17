import { describe, expect, it } from "vitest";
import {
  addBox,
  addCircle,
  addSegment,
  addWalls,
  driveKinematic,
  stepWorld,
  sweepAgainst,
  sweepCircle,
  sweepSegment,
} from "../index";
import { makeWorld } from "./helpers";

describe("sweep primitives", () => {
  it("sweepCircle finds the first touch and its normal", () => {
    const hit = sweepCircle(0, 0, 100, 0, 50, 0, 10);
    expect(hit?.t).toBeCloseTo(0.4);
    expect(hit).toMatchObject({ nx: -1 });
    expect(Math.abs(hit?.ny ?? 1)).toBeLessThan(1e-9);
  });

  it("sweepCircle ignores misses, separating motion, overlap, short reach and standing still", () => {
    expect(sweepCircle(0, 0, 100, 0, 50, 30, 10)).toBeNull();
    expect(sweepCircle(0, 0, -100, 0, 50, 0, 10)).toBeNull();
    // Already overlapping: an immediate touch while moving deeper, nothing when moving out or centred.
    expect(sweepCircle(45, 0, 100, 0, 50, 0, 10)).toMatchObject({ t: 0, nx: -1 });
    expect(sweepCircle(45, 0, -100, 0, 50, 0, 10)).toBeNull();
    expect(sweepCircle(50, 0, 100, 0, 50, 0, 10)).toBeNull();
    expect(sweepCircle(0, 0, 10, 0, 50, 0, 10)).toBeNull();
    expect(sweepCircle(0, 0, 0, 0, 50, 0, 10)).toBeNull();
  });

  it("sweepSegment hits a side, a cap, and ignores near misses and moving away", () => {
    const side = sweepSegment(50, -50, 5, 0, 100, 0, 0, 100, 0);
    expect(side?.t).toBeCloseTo(0.45);
    expect(side).toMatchObject({ nx: 0, ny: -1 });
    const below = sweepSegment(50, 50, 5, 0, -100, 0, 0, 100, 0);
    expect(below).toMatchObject({ nx: 0, ny: 1 });
    const cap = sweepSegment(-50, 0, 5, 100, 0, 0, 0, 100, 0);
    expect(cap?.t).toBeCloseTo(0.45);
    expect(sweepSegment(150, -50, 5, 0, 100, 0, 0, 100, 0)).toBeNull();
    expect(sweepSegment(50, -50, 5, 0, -100, 0, 0, 100, 0)).toBeNull();
    expect(sweepSegment(50, -50, 5, 0, 10, 0, 0, 100, 0)).toBeNull();
    expect(sweepSegment(50, -2, 5, 0, 100, 0, 0, 100, 0)).toMatchObject({ t: 0, nx: 0, ny: -1 });
    expect(sweepSegment(50, -2, 5, 0, -100, 0, 0, 100, 0)).toBeNull();
    expect(sweepSegment(150, -2, 5, 0, 100, 0, 0, 100, 0)).toBeNull();
    expect(sweepSegment(5, 5, 1, 10, 0, 5, 5, 5, 5)).toBeNull();
  });

  it("sweepAgainst handles circles, segments and boxes", () => {
    const w = makeWorld({ seed: 1 });
    const circle = addCircle(w, "static", 10);
    const wall = addSegment(w, -50, 0, 50, 0);
    const box = addBox(w, "static", 10, 10);
    expect(sweepAgainst(-100, 0, 5, 200, 0, circle, 0, 0)?.t).toBeCloseTo(0.425);
    expect(sweepAgainst(0, -100, 5, 0, 200, wall, 0, 0)?.t).toBeCloseTo(0.475);
    expect(sweepAgainst(-100, 0, 5, 200, 0, box, 0, 0)?.t).toBeCloseTo(0.425);
    expect(sweepAgainst(0, 100, 5, 0, -200, box, 0, 0)?.t).toBeCloseTo(0.425);
    expect(sweepAgainst(100, 0, 5, -200, 0, box, 0, 0)?.t).toBeCloseTo(0.425);
    expect(sweepAgainst(0, -100, 5, 0, 200, box, 0, 0)?.t).toBeCloseTo(0.425);
  });
});

describe("CCD prevents tunnelling", () => {
  it("a fast ball does not pass through a thin wall at any speed", () => {
    for (const speed of [500, 2000, 4000, 5000]) {
      const world = makeWorld({ seed: 1, maxSpeed: 5000 });
      addSegment(world, 100, -500, 100, 500, { restitution: 0.9, friction: 0 });
      const ball = addCircle(world, "dynamic", 2, {
        x: 0,
        vx: speed,
        restitution: 0.9,
        friction: 0,
      });
      for (let i = 0; i < 20; i += 1) {
        stepWorld(world);
        expect(ball.x).toBeLessThan(100);
      }
      expect(ball.vx).toBeLessThan(0);
    }
  });

  it("a fast ball does not pass through a thin box or a small circle", () => {
    const world = makeWorld({ seed: 1, maxSpeed: 5000 });
    addBox(world, "static", 1, 100, { x: 100 });
    addCircle(world, "static", 2, { x: 200, y: 300 });
    const first = addCircle(world, "dynamic", 1, { x: 0, vx: 4800 });
    const second = addCircle(world, "dynamic", 1, { x: 100, y: 300, vx: 4800, vy: 0 });
    for (let i = 0; i < 10; i += 1) {
      stepWorld(world);
      expect(first.x).toBeLessThan(100);
      expect(second.x).toBeLessThan(200);
    }
    expect(first.vx).toBeLessThan(0);
    expect(second.vx).toBeLessThan(0);
  });

  it("a fast ball is caught by a paddle that moves into its path", () => {
    const world = makeWorld({ seed: 1, maxSpeed: 5000 });
    const paddle = addCircle(world, "kinematic", 10, { x: 100, y: 0, restitution: 1, friction: 0 });
    const ball = addCircle(world, "dynamic", 2, { x: 0, vx: 3000, restitution: 1, friction: 0 });
    driveKinematic(world, paddle.id, 80, 0);
    for (let i = 0; i < 10; i += 1) {
      stepWorld(world);
      expect(ball.x).toBeLessThan(paddle.x);
    }
    expect(ball.vx).toBeLessThan(0);
  });

  it("a paddle sweeping into a resting ball gives it the paddle's speed", () => {
    const world = makeWorld({ seed: 1 });
    const paddle = addCircle(world, "kinematic", 10, { x: 0, y: 0, restitution: 1, friction: 0 });
    const ball = addCircle(world, "dynamic", 5, { x: 40, restitution: 1, friction: 0 });
    for (let i = 0; i < 10; i += 1) {
      driveKinematic(world, paddle.id, paddle.x + 5, 0);
      stepWorld(world);
    }
    expect(ball.vx).toBeGreaterThan(300);
  });

  it("a ball squeezed into a corner stays inside the walls", () => {
    const world = makeWorld({ seed: 1, maxSpeed: 5000 });
    addWalls(world, 0, 0, 100, 100, { restitution: 1, friction: 0 });
    const ball = addCircle(world, "dynamic", 3, {
      x: 50,
      y: 50,
      vx: 3000,
      vy: 2900,
      restitution: 1,
      friction: 0,
    });
    for (let i = 0; i < 200; i += 1) {
      stepWorld(world);
      expect(ball.x).toBeGreaterThan(-1);
      expect(ball.x).toBeLessThan(101);
      expect(ball.y).toBeGreaterThan(-1);
      expect(ball.y).toBeLessThan(101);
    }
  });

  it("a ball trapped between a wall and an approaching paddle never escapes through the wall", () => {
    const world = makeWorld({ seed: 1, maxSpeed: 5000 });
    addSegment(world, 0, -100, 0, 100, { restitution: 0.5 });
    const paddle = addBox(world, "kinematic", 5, 50, { x: 40, restitution: 0.5 });
    const ball = addCircle(world, "dynamic", 4, { x: 20, restitution: 0.5 });
    for (let i = 0; i < 60; i += 1) {
      // The paddle closes in and stops with 2 units to spare beside the ball's 8-unit width.
      driveKinematic(world, paddle.id, Math.max(15, paddle.x - 3), 0);
      stepWorld(world);
      expect(ball.x).toBeGreaterThan(3.9);
    }
    expect(ball.x).toBeLessThan(paddle.x);
  });
});

describe("CCD fuzz", () => {
  it("many fast balls from random seeds never leave a walled arena", () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const world = makeWorld({ seed, maxSpeed: 5000 });
      addWalls(world, 0, 0, 200, 300, { restitution: 0.9, friction: 0.1 });
      addBox(world, "static", 20, 3, { x: 100, y: 150 });
      for (let i = 0; i < 12; i += 1) {
        addCircle(world, "dynamic", 2 + world.rng.next() * 4, {
          x: 20 + world.rng.next() * 160,
          y: 20 + world.rng.next() * 100,
          vx: (world.rng.next() - 0.5) * 9000,
          vy: (world.rng.next() - 0.5) * 9000,
          restitution: 0.9,
        });
      }
      for (let step = 0; step < 300; step += 1) {
        stepWorld(world);
        for (const body of world.bodies) {
          if (body.type !== "dynamic") continue;
          expect(body.x).toBeGreaterThan(-1);
          expect(body.x).toBeLessThan(201);
          expect(body.y).toBeGreaterThan(-1);
          expect(body.y).toBeLessThan(301);
        }
      }
    }
  });
});
