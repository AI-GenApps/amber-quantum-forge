import { describe, expect, it } from "vitest";
import {
  addBox,
  addCircle,
  addWalls,
  cloneWorld,
  driveKinematic,
  snapshotWorld,
  stepWorld,
  type World,
} from "../index";
import { makeWorld } from "./helpers";

/** A busy scene whose randomness comes only from the world's seeded generator. */
const buildScene = (seed: number | string): World => {
  const world = makeWorld({ seed, gravityY: 120, maxSpeed: 3000 });
  addWalls(world, 0, 0, 300, 500, { restitution: 0.8, friction: 0.3 });
  addBox(world, "static", 30, 6, { x: 150, y: 300, restitution: 0.6 });
  addCircle(world, "kinematic", 14, { x: 150, y: 450, label: "paddle" });
  for (let i = 0; i < 24; i += 1) {
    addCircle(world, "dynamic", 4 + world.rng.next() * 5, {
      x: 20 + world.rng.next() * 260,
      y: 20 + world.rng.next() * 200,
      vx: (world.rng.next() - 0.5) * 900,
      vy: (world.rng.next() - 0.5) * 900,
      restitution: 0.4 + world.rng.next() * 0.5,
      friction: world.rng.next() * 0.6,
      mass: 0.5 + world.rng.next() * 3,
    });
  }
  for (let i = 0; i < 4; i += 1) {
    addBox(world, "dynamic", 6, 6, { x: 40 + i * 60, y: 250, restitution: 0.2 });
  }
  return world;
};

const play = (world: World, steps: number): void => {
  const paddle = world.bodies.find((body) => body.label === "paddle");
  for (let i = 0; i < steps; i += 1) {
    if (paddle) driveKinematic(world, paddle.id, 150 + Math.sin(world.tick / 20) * 100, 450, 600);
    stepWorld(world);
  }
};

describe("determinism", () => {
  it("same seed and step count gives deeply identical state", () => {
    const a = buildScene(2024);
    const b = buildScene(2024);
    expect(snapshotWorld(a)).toEqual(snapshotWorld(b));
    play(a, 600);
    play(b, 600);
    expect(snapshotWorld(a)).toEqual(snapshotWorld(b));
    expect(snapshotWorld(a).tick).toBe(600);
    expect(a.events).toEqual(b.events);
  });

  it("string seeds are deterministic too", () => {
    const a = buildScene("duo-arcade");
    const b = buildScene("duo-arcade");
    play(a, 300);
    play(b, 300);
    expect(snapshotWorld(a)).toEqual(snapshotWorld(b));
  });

  it("a different seed gives a different outcome", () => {
    const a = buildScene(1);
    const b = buildScene(2);
    play(a, 300);
    play(b, 300);
    expect(snapshotWorld(a)).not.toEqual(snapshotWorld(b));
  });

  it("stepping in two halves equals stepping straight through, and a mid-run clone follows the original", () => {
    const whole = buildScene(7);
    play(whole, 400);
    const split = buildScene(7);
    play(split, 150);
    const forked = cloneWorld(split);
    play(split, 250);
    expect(snapshotWorld(split)).toEqual(snapshotWorld(whole));
    expect(forked.tick).toBe(150);
    play(forked, 250);
    expect(snapshotWorld(forked)).toEqual(snapshotWorld(whole));
  });

  it("the simulation stays finite and inside the arena after a long run", () => {
    const world = buildScene(99);
    play(world, 1200);
    for (const body of world.bodies) {
      expect(Number.isFinite(body.x) && Number.isFinite(body.y)).toBe(true);
      if (body.type === "dynamic") {
        expect(body.x).toBeGreaterThan(-20);
        expect(body.x).toBeLessThan(320);
        expect(body.y).toBeGreaterThan(-20);
        expect(body.y).toBeLessThan(520);
      }
    }
  });
});
