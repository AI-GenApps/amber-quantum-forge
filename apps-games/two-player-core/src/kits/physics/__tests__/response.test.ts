import { describe, expect, it } from "vitest";
import { addBox, addCircle, addSegment, addWalls, stepWorld, type World } from "../index";
import { makeWorld } from "./helpers";

const run = (steps: number, world: World) => {
  for (let i = 0; i < steps; i += 1) stepWorld(world);
};

describe("restitution", () => {
  const dropOnFloor = (restitution: number) => {
    const world = makeWorld({ seed: 1 });
    addSegment(world, -100, 100, 100, 100, { restitution, friction: 0 });
    const ball = addCircle(world, "dynamic", 5, { y: 50, vy: 300, restitution, friction: 0 });
    run(30, world);
    return ball;
  };

  it("keeps speed times the restitution coefficient after a head-on bounce", () => {
    const ball = dropOnFloor(0.6);
    expect(ball.vy).toBeCloseTo(-180, 0);
    expect(ball.y).toBeLessThan(95);
  });

  it("a perfectly elastic ball returns at full speed and an inelastic one stops", () => {
    expect(dropOnFloor(1).vy).toBeCloseTo(-300, 0);
    expect(Math.abs(dropOnFloor(0).vy)).toBeLessThan(1e-6);
  });

  it("uses the livelier of the two surfaces", () => {
    const world = makeWorld({ seed: 1 });
    addSegment(world, -100, 100, 100, 100, { restitution: 0.9, friction: 0 });
    const ball = addCircle(world, "dynamic", 5, { y: 50, vy: 300, restitution: 0.1, friction: 0 });
    run(30, world);
    expect(ball.vy).toBeCloseTo(-270, 0);
  });

  it("does not bounce on slow resting contacts (rest threshold)", () => {
    const world = makeWorld({ seed: 1, gravityY: 400 });
    addSegment(world, -100, 100, 100, 100, { restitution: 1 });
    const ball = addCircle(world, "dynamic", 5, { y: 95, restitution: 1 });
    run(240, world);
    expect(ball.y).toBeCloseTo(95, 1);
    expect(Math.abs(ball.vy)).toBeLessThan(10);
  });
});

describe("friction", () => {
  const slide = (floorFriction: number) => {
    const world = makeWorld({ seed: 1 });
    addSegment(world, -1000, 100, 1000, 100, { friction: floorFriction, restitution: 0 });
    const ball = addCircle(world, "dynamic", 5, {
      x: 0,
      y: 94,
      vx: 200,
      vy: 100,
      friction: floorFriction,
      restitution: 0,
    });
    run(10, world);
    return ball;
  };

  it("slows tangential motion on impact in proportion to the coefficient", () => {
    const slick = slide(0);
    const grippy = slide(0.5);
    expect(slick.vx).toBeCloseTo(200, 3);
    // Normal impulse 100, mu 0.5: tangential loss is 50.
    expect(grippy.vx).toBeCloseTo(150, 0);
  });

  it("never reverses the slide direction", () => {
    const grippy = slide(1);
    expect(grippy.vx).toBeGreaterThanOrEqual(0);
    expect(grippy.vx).toBeCloseTo(100, 0);
  });
});

describe("integration", () => {
  it("applies gravity and linear damping, and clamps to the max speed", () => {
    const world = makeWorld({ seed: 1, gravityY: 600, maxSpeed: 250 });
    const fall = addCircle(world, "dynamic", 1);
    const drag = addCircle(world, "dynamic", 1, { vx: 100, damping: 5 });
    run(60, world);
    expect(fall.vy).toBe(250);
    expect(drag.vx).toBeLessThan(25);
    expect(drag.vx).toBeGreaterThan(0);
  });

  it("transfers momentum in a head-on elastic collision between equal masses", () => {
    const world = makeWorld({ seed: 1 });
    const a = addCircle(world, "dynamic", 5, { x: 0, vx: 200, restitution: 1, friction: 0 });
    const b = addCircle(world, "dynamic", 5, { x: 30, restitution: 1, friction: 0 });
    run(30, world);
    expect(a.vx).toBeCloseTo(0, 0);
    expect(b.vx).toBeCloseTo(200, 0);
  });

  it("a heavy body barely changes speed when hit by a light one", () => {
    const world = makeWorld({ seed: 1 });
    const light = addCircle(world, "dynamic", 3, { x: 0, vx: 100, mass: 1, restitution: 1 });
    const heavy = addCircle(world, "dynamic", 8, { x: 40, mass: 100, restitution: 1 });
    run(30, world);
    expect(light.vx).toBeLessThan(-90);
    expect(Math.abs(heavy.vx)).toBeLessThan(5);
  });

  it("reports hit and overlap events, and ignores sensors for collisions", () => {
    const world = makeWorld({ seed: 1 });
    addSegment(world, -100, 50, 100, 50, { label: "floor" });
    const ball = addCircle(world, "dynamic", 5, { y: 20, vy: 200, label: "ball" });
    const zone = addBox(world, "static", 10, 10, { y: 30, sensor: true, label: "goal" });
    let sawHit = false;
    let sawOverlap = false;
    for (let i = 0; i < 40; i += 1) {
      stepWorld(world);
      sawHit ||= world.events.some((e) => e.kind === "hit" && e.impulse > 0);
      sawOverlap ||= world.events.some(
        (e) => e.kind === "overlap" && e.a === zone.id && e.b === ball.id,
      );
    }
    expect(sawHit).toBe(true);
    expect(sawOverlap).toBe(true);
    expect(ball.y).toBeLessThan(50);
  });

  it("sensor events honour the collision filter and moving sensors drift freely", () => {
    const world = makeWorld({ seed: 1 });
    addBox(world, "static", 10, 10, { sensor: true, group: 2, mask: 2 });
    addCircle(world, "dynamic", 3, { group: 1, mask: 1 });
    const drifter = addCircle(world, "dynamic", 3, { sensor: true, vx: 60, x: 100 });
    stepWorld(world);
    expect(world.events).toEqual([]);
    expect(drifter.x).toBeGreaterThan(100);
  });
});

describe("dynamic boxes", () => {
  it("rest on a box floor and push each other apart", () => {
    const world = makeWorld({ seed: 1, gravityY: 500 });
    addBox(world, "static", 100, 10, { y: 100 });
    const lower = addBox(world, "dynamic", 10, 10, { y: 70, restitution: 0 });
    const upper = addBox(world, "dynamic", 10, 10, { y: 30, restitution: 0 });
    run(300, world);
    expect(lower.y).toBeCloseTo(80, 0);
    expect(upper.y).toBeLessThan(lower.y - 15);
  });

  it("a ball in a walled arena stays inside", () => {
    const world = makeWorld({ seed: 2 });
    addWalls(world, 0, 0, 100, 100, { restitution: 1, friction: 0 });
    const ball = addCircle(world, "dynamic", 4, {
      x: 50,
      y: 50,
      vx: 310,
      vy: -270,
      restitution: 1,
      friction: 0,
    });
    for (let i = 0; i < 600; i += 1) {
      stepWorld(world);
      expect(ball.x).toBeGreaterThan(0);
      expect(ball.x).toBeLessThan(100);
      expect(ball.y).toBeGreaterThan(0);
      expect(ball.y).toBeLessThan(100);
    }
  });
});
