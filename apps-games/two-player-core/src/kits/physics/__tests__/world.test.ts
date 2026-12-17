import { describe, expect, it } from "vitest";
import {
  addBox,
  addCircle,
  addSegment,
  addWalls,
  cloneWorld,
  createWorld,
  driveKinematic,
  findByLabel,
  getBody,
  removeBody,
  snapshotWorld,
  stepWorld,
} from "../index";
import { makeWorld } from "./helpers";

describe("world setup", () => {
  it("applies defaults and options", () => {
    const world = makeWorld({ seed: 1 });
    expect(world.dt).toBeCloseTo(1 / 60);
    expect(world.substeps).toBe(4);
    expect(world.gravityY).toBe(0);
    const custom = makeWorld({ seed: 1, dt: 0.01, substeps: 2, gravityY: 9, maxSpeed: 10 });
    expect([custom.dt, custom.substeps, custom.gravityY, custom.maxSpeed]).toEqual([
      0.01, 2, 9, 10,
    ]);
  });

  it("rejects invalid configuration with a descriptive error", () => {
    expect(() => makeWorld({ seed: 1, dt: 0 })).toThrow(/dt must be positive/);
    expect(() => makeWorld({ seed: 1, substeps: 0 })).toThrow(/substeps/);
    expect(() => makeWorld({ seed: 1, substeps: 1.5 })).toThrow(/substeps/);
    const world = makeWorld({ seed: 1 });
    expect(() => addCircle(world, "dynamic", 0)).toThrow(/radius/);
    expect(() => addCircle(world, "dynamic", 1, { mass: 0 })).toThrow(/mass/);
    expect(() => addBox(world, "static", 0, 1)).toThrow(/half extents/);
    expect(() => getBody(world, 99)).toThrow(/does not exist/);
  });

  it("adds bodies with ids, inverse mass and static velocity locked", () => {
    const world = makeWorld({ seed: 1 });
    const ball = addCircle(world, "dynamic", 5, { mass: 4, label: "ball", x: 3, y: 4 });
    const crate = addBox(world, "static", 2, 3, { vx: 5, vy: 5 });
    expect(ball.id).toBe(1);
    expect(crate.id).toBe(2);
    expect(ball.invMass).toBe(0.25);
    expect(crate.invMass).toBe(0);
    expect([crate.vx, crate.vy]).toEqual([0, 0]);
    expect(findByLabel(world, "ball")).toBe(ball);
    expect(findByLabel(world, "nope")).toBeUndefined();
    removeBody(world, ball.id);
    expect(world.bodies).toHaveLength(1);
  });

  it("builds four labelled walls around a rectangle", () => {
    const world = makeWorld({ seed: 1 });
    const walls = addWalls(world, 0, 0, 100, 200);
    expect(walls.map((wall) => wall.label)).toEqual([
      "wall-top",
      "wall-right",
      "wall-bottom",
      "wall-left",
    ]);
    const seg = addSegment(world, 0, 0, 1, 1, { label: "rail" });
    expect(seg.shape.type).toBe("segment");
    expect(seg.type).toBe("static");
  });

  it("drives a kinematic body to a target and caps its speed", () => {
    const world = makeWorld({ seed: 1 });
    const paddle = addCircle(world, "kinematic", 10, { x: 0, y: 0 });
    driveKinematic(world, paddle.id, 1, 0);
    expect(paddle.vx).toBeCloseTo(60);
    stepWorld(world);
    expect(paddle.x).toBeCloseTo(1, 5);
    driveKinematic(world, paddle.id, 101, 0, 30);
    expect(Math.hypot(paddle.vx, paddle.vy)).toBeCloseTo(30);
    const ball = addCircle(world, "dynamic", 1);
    expect(() => driveKinematic(world, ball.id, 0, 0)).toThrow(/not kinematic/);
  });
});

describe("snapshots and clones", () => {
  const build = () => {
    const world = makeWorld({ seed: "clone", gravityY: 100 });
    addWalls(world, 0, 0, 100, 100);
    addCircle(world, "dynamic", 4, { x: 50, y: 10, vx: 30, restitution: 0.8 });
    return world;
  };

  it("snapshots plain data that does not alias the world", () => {
    const world = build();
    const before = snapshotWorld(world);
    stepWorld(world);
    expect(before.tick).toBe(0);
    expect(snapshotWorld(world)).not.toEqual(before);
  });

  it("clones a world that then evolves identically and independently", () => {
    const world = build();
    for (let i = 0; i < 20; i += 1) stepWorld(world);
    const copy = cloneWorld(world);
    expect(snapshotWorld(copy)).toEqual(snapshotWorld(world));
    for (let i = 0; i < 60; i += 1) stepWorld(copy);
    const frozen = snapshotWorld(world);
    expect(snapshotWorld(world)).toEqual(frozen);
    for (let i = 0; i < 60; i += 1) stepWorld(world);
    expect(snapshotWorld(copy)).toEqual(snapshotWorld(world));
    expect(copy.rng.next()).toBe(world.rng.next());
  });
});

describe("cloneWorld without a restorer", () => {
  it("fails fast with a descriptive message", async () => {
    const { createRng } = await import("@web-games/kit");
    const world = createWorld({ seed: 1, rng: createRng(1) });
    expect(() => cloneWorld(world)).toThrow(/restoreRng/);
  });
});
