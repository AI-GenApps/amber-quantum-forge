import { describe, expect, it } from "vitest";
import {
  addBox,
  addCircle,
  addWalls,
  cloneWorld,
  driveKinematic,
  getBody,
  snapshotWorld,
  stepWorld,
} from "../index";
import { makeWorld } from "./helpers";

/** Air-hockey style table: puck, four walls, a goal sensor at each end and a paddle per seat. */
const buildTable = (seed: number) => {
  const world = makeWorld({ seed, substeps: 4, maxSpeed: 2500 });
  addWalls(world, 0, 0, 300, 500, { restitution: 0.95, friction: 0 });
  const topGoal = addBox(world, "static", 50, 4, { x: 150, y: 2, sensor: true, label: "goal-p2" });
  const bottomGoal = addBox(world, "static", 50, 4, {
    x: 150,
    y: 498,
    sensor: true,
    label: "goal-p1",
  });
  const puck = addCircle(world, "dynamic", 12, {
    x: 150,
    y: 250,
    vx: 60,
    vy: 700,
    restitution: 0.95,
    friction: 0,
    damping: 0.2,
    label: "puck",
  });
  const p1 = addCircle(world, "kinematic", 24, {
    x: 150,
    y: 440,
    label: "paddle-p1",
    restitution: 0.9,
    friction: 0,
  });
  const p2 = addCircle(world, "kinematic", 24, {
    x: 150,
    y: 60,
    label: "paddle-p2",
    restitution: 0.9,
    friction: 0,
  });
  return { world, puck, p1, p2, topGoal, bottomGoal };
};

describe("two-paddle demo scene", () => {
  it("the puck rebounds off walls and paddles and never leaves the table", () => {
    const { world, puck, p1, p2 } = buildTable(5);
    let paddleHits = 0;
    let wallHits = 0;
    for (let i = 0; i < 900; i += 1) {
      // Both paddles chase the puck's x, kept on their own side: a stand-in for player and bot input.
      driveKinematic(world, p1.id, puck.x, 440, 500);
      driveKinematic(world, p2.id, puck.x, 60, 500);
      stepWorld(world);
      for (const event of world.events) {
        if (event.kind !== "hit") continue;
        const other = getBody(world, event.a === puck.id ? event.b : event.a);
        if (other.label.startsWith("paddle")) paddleHits += 1;
        if (other.label.startsWith("wall")) wallHits += 1;
      }
      expect(puck.x).toBeGreaterThan(0);
      expect(puck.x).toBeLessThan(300);
      expect(puck.y).toBeGreaterThan(0);
      expect(puck.y).toBeLessThan(500);
    }
    expect(paddleHits).toBeGreaterThan(0);
    expect(wallHits).toBeGreaterThan(0);
  });

  it("reports a goal as an overlap with the goal sensor, sensor first", () => {
    const { world, puck, p2, topGoal } = buildTable(5);
    puck.vx = 0;
    puck.vy = -700;
    let goalEvent = false;
    for (let i = 0; i < 120 && !goalEvent; i += 1) {
      driveKinematic(world, p2.id, 30, 60, 500);
      stepWorld(world);
      goalEvent = world.events.some(
        (event) => event.kind === "overlap" && event.a === topGoal.id && event.b === puck.id,
      );
    }
    expect(goalEvent).toBe(true);
    expect(puck.y).toBeGreaterThan(0);
  });

  it("a cloned table predicts the real shot, so a physics-planning bot can try before it hits", () => {
    const { world, puck, p1 } = buildTable(11);
    puck.vx = 0;
    puck.vy = 0;
    const plan = cloneWorld(world);
    const planPaddle = getBody(plan, p1.id);
    for (let i = 0; i < 40; i += 1) {
      driveKinematic(plan, planPaddle.id, 150, 200, 400);
      stepWorld(plan);
    }
    // The plan moved only its own copy.
    expect(p1.y).toBe(440);
    for (let i = 0; i < 40; i += 1) {
      driveKinematic(world, p1.id, 150, 200, 400);
      stepWorld(world);
    }
    expect(snapshotWorld(world)).toEqual(snapshotWorld(plan));
    expect(getBody(world, puck.id).y).toBeLessThan(250);
  });
});
