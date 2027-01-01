import { quatFromForward, rotateVec, uprightness } from "@city-drive/core";
import { describe, expect, it } from "vitest";
import fixture from "../../content/maps/fixture-loop.json";
import type { CityMap } from "../../src/map/format";
import { RaceSim } from "../../src/sim";
import { headingOf, speedOf, turnBetween } from "../car/flat";

const map = fixture as unknown as CityMap;
const FORWARD = { x: 0, y: 0, z: 1 };
const go = { throttle: 1, steer: 0, handbrake: false, reset: false };

/** A car on the south straight (z = 60, heading +x, walls 7 m either side), at speed. */
async function launch(kmh: number, degrees: number, x = -100, z = 60) {
  const sim = await RaceSim.create(map);
  for (let i = 0; i < 180; i++) sim.step(go);
  const angle = (degrees * Math.PI) / 180;
  // Positive degrees head for the right-hand wall, which is +z here.
  const dx = Math.cos(angle);
  const dz = Math.sin(angle);
  sim.place({ position: { x, y: 0.9, z }, rotation: quatFromForward(dx, dz) });
  for (let i = 0; i < 30; i++) sim.step({ ...go, throttle: 0 });
  sim.physics.world
    .getRigidBody(sim.car.bodyHandle)
    .setLinvel({ x: (dx * kmh) / 3.6, y: 0, z: (dz * kmh) / 3.6 }, true);
  return sim;
}

describe("walls", () => {
  it("lets a 10 degree touch at 150 km/h glide along", async () => {
    const sim = await launch(150, 10, -100, 63);
    for (let i = 0; i < 180; i++) {
      sim.step({ ...go, throttle: 0.5 });
      if (sim.state().position.offset + 1.2 > sim.state().position.right) break;
    }
    for (let i = 0; i < 30; i++) sim.step({ ...go, throttle: 0.5 });
    const { car } = sim.state();
    expect(speedOf(car.velocity) * 3.6).toBeGreaterThan(132);
    const nose = headingOf(rotateVec(car.rotation, FORWARD));
    expect(Math.abs(turnBetween(90, nose))).toBeLessThan(6);
    expect(sim.state().respawned).toBe(false);
  });

  it("takes speed off a 45 degree hit and never lets the car through", async () => {
    const sim = await launch(100, 45, -60);
    let furthest = 0;
    let atHit: number | undefined;
    let ticks = 0;
    for (let i = 0; i < 120 && ticks < 30; i++) {
      const before = speedOf(sim.state().car.velocity) * 3.6;
      sim.step({ ...go, throttle: 0 });
      furthest = Math.max(furthest, sim.state().position.offset);
      if (atHit === undefined && sim.state().hit > 0) atHit = before;
      if (atHit !== undefined) ticks++;
    }
    const kept = (speedOf(sim.state().car.velocity) * 3.6) / (atHit as number);
    expect(kept).toBeGreaterThan(0.4);
    expect(kept).toBeLessThan(0.75);
    expect(furthest).toBeLessThan(7);
  });

  it.each([90, 60, -90])("holds the car at top speed, %i degrees into a wall", async (degrees) => {
    const sim = await launch(232, degrees);
    for (let i = 0; i < 120; i++) {
      sim.step(go);
      const { position } = sim.state();
      expect(Math.abs(position.offset)).toBeLessThan(7);
    }
  });

  it("has a flipped car driving again within 1.5 s", async () => {
    const sim = await launch(0, 0);
    sim.physics.world
      .getRigidBody(sim.car.bodyHandle)
      .setRotation({ x: 0, y: 0, z: 1, w: 0 }, true);
    let ticks = 0;
    while (!sim.state().respawned) {
      sim.step(go);
      if (++ticks > 120) break;
    }
    expect(ticks / 60).toBeLessThanOrEqual(1.5);
    for (let i = 0; i < 60; i++) sim.step(go);
    expect(uprightness(sim.state().car.rotation)).toBeGreaterThan(0.9);
    expect(sim.state().car.speedKmh).toBeGreaterThan(10);
  });

  it("says so when the gas holds a car square into a wall, then puts it back", async () => {
    const sim = await launch(0, 90, -100, 63);
    let pinnedAt: number | undefined;
    let ticks = 0;
    while (!sim.state().respawned && ticks < 600) {
      sim.step(go);
      ticks++;
      if (sim.state().pinned) pinnedAt ??= ticks;
    }
    // 0.7 s of being pinned, after the few metres it takes to reach the wall.
    expect((pinnedAt as number) / 60).toBeGreaterThan(0.7);
    expect((pinnedAt as number) / 60).toBeLessThan(2);
    expect(sim.state().respawned).toBe(true);
    expect(ticks / 60).toBeLessThan(3);
  });

  it("puts the car back on the road when asked", async () => {
    const sim = await launch(100, 20);
    for (let i = 0; i < 20; i++) sim.step(go);
    sim.step({ ...go, reset: true });
    expect(sim.state().respawned).toBe(true);
    expect(Math.abs(sim.state().position.offset)).toBeLessThan(0.5);
  });
});
