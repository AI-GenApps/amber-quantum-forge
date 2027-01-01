import { quatFromForward } from "@city-drive/core";
import { describe, expect, it } from "vitest";
import cityJson from "../../content/maps/lower-manhattan.json";
import { createAutopilot } from "../../src/car/autopilot";
import { RACER } from "../../src/car/spec";
import type { CityMap } from "../../src/map/format";
import { RaceSim } from "../../src/sim";

const map = cityJson as unknown as CityMap;

describe("Harbor Loop", () => {
  it("is lapped by the scripted helper in 55 to 85 s with no reset, quickly enough to simulate", async () => {
    const sim = await RaceSim.create(map);
    const pilot = createAutopilot(sim.track, RACER);
    const costs: number[] = [];
    let resets = 0;
    let furthestOut = 0;
    while (sim.state().lap.lap < 2 && costs.length < 60 * 120) {
      const input = { ...pilot(sim.state().car), reset: false };
      const started = process.hrtime.bigint();
      sim.step(input);
      costs.push(Number(process.hrtime.bigint() - started) / 1e6);
      const { position, respawned } = sim.state();
      if (respawned) resets++;
      furthestOut = Math.max(
        furthestOut,
        position.offset - position.right,
        -position.offset - position.left,
      );
    }
    const time = sim.state().lap.last?.time ?? 0;
    const median = costs.sort((a, b) => a - b)[costs.length >> 1] as number;
    console.info(`Harbor Loop: ${time.toFixed(2)} s, median step ${median.toFixed(3)} ms`);
    expect(resets).toBe(0);
    expect(furthestOut).toBeLessThanOrEqual(0);
    expect(time).toBeGreaterThan(55);
    expect(time).toBeLessThan(85);
    expect(median).toBeLessThan(0.7);
  });

  it("is not lapped faster by holding Drift all the way round", async () => {
    const lap = async (handbrake: boolean) => {
      const sim = await RaceSim.create(map);
      const pilot = createAutopilot(sim.track, RACER);
      for (let i = 0; i < 60 * 120 && sim.state().lap.lap < 2; i++)
        sim.step({ ...pilot(sim.state().car), handbrake, reset: false });
      return sim.state().lap.last?.time ?? Number.NaN;
    };
    expect(await lap(true)).toBeGreaterThan(await lap(false));
  });

  it("never lets a car through a wall at top speed, anywhere round the lap", async () => {
    const sim = await RaceSim.create(map);
    for (let i = 0; i < 180; i++)
      sim.step({ throttle: 0, steer: 0, handbrake: false, reset: false });
    for (let index = 0; index < sim.track.count; index += 12) {
      for (const side of [1, -1] as const) {
        const p = sim.track.point(index);
        const d = sim.track.direction(index);
        // Forty degrees off the road, toward one wall.
        const dx = d.x * 0.766 - d.z * 0.643 * side;
        const dz = d.z * 0.766 + d.x * 0.643 * side;
        sim.place({ position: { x: p.x, y: 0.9, z: p.z }, rotation: quatFromForward(dx, dz) });
        sim.physics.world
          .getRigidBody(sim.car.bodyHandle)
          .setLinvel({ x: dx * 64, y: 0, z: dz * 64 }, true);
        for (let i = 0; i < 30; i++) {
          sim.step({ throttle: 1, steer: 0, handbrake: false, reset: false });
          const { position, respawned } = sim.state();
          expect(respawned, `sample ${index}, side ${side}`).toBe(false);
          expect(position.offset, `sample ${index}`).toBeLessThan(position.right);
          expect(position.offset, `sample ${index}`).toBeGreaterThan(-position.left);
        }
      }
    }
  });
});
