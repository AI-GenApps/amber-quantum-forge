import { describe, expect, it } from "vitest";
import fixture from "../../content/maps/fixture-loop.json";
import { createAutopilot } from "../../src/car/autopilot";
import { RACER } from "../../src/car/spec";
import { Lap } from "../../src/lap/lap";
import type { CityMap } from "../../src/map/format";
import { RaceSim } from "../../src/sim";
import { Track } from "../../src/track/track";

const map = fixture as unknown as CityMap;
const idle = { throttle: 0, steer: 0, handbrake: false, reset: false };

/** Moves a point along the line, as a car would. */
function drive(lap: Lap, track: Track, from: number, metres: number, offset = 0) {
  const direction = Math.sign(metres);
  for (let moved = 0; moved <= Math.abs(metres); moved += 1) {
    const p = track.at(from + moved * direction);
    const right = { x: -p.tz, z: p.tx };
    const position = track.locate(p.x + right.x * offset, p.z + right.z * offset);
    lap.step(position, 30 * direction);
  }
}

function started() {
  const track = new Track(map.circuit);
  const lap = new Lap(track);
  for (let i = 0; i < 180; i++) lap.step(track.locate(0, 60), 0);
  return { track, lap };
}

describe("lap rules", () => {
  it("counts down 3, 2, 1 and starts the clock on GO", () => {
    const track = new Track(map.circuit);
    const lap = new Lap(track);
    const seen: number[] = [];
    for (let i = 0; i < 180; i++) {
      seen.push(lap.state().countdown);
      lap.step(track.locate(0, 60), 0);
    }
    expect([seen[0], seen[60], seen[120]]).toEqual([3, 2, 1]);
    expect(lap.state()).toMatchObject({ countdown: 0, time: 0 });
  });

  it("finishes a lap through every checkpoint in order", () => {
    const { track, lap } = started();
    drive(lap, track, -12, track.length + 24);
    const state = lap.state();
    expect(state.lap).toBe(2);
    expect(state.last?.splits).toHaveLength(map.circuit.checkpoints.length);
    expect(state.best).toEqual(state.last);
  });

  it("does not count a lap with a checkpoint skipped", () => {
    const { track, lap } = started();
    drive(lap, track, -12, 40);
    // Jump past the first checkpoint, as a reset or a shortcut would.
    const cp = track.alongAt(map.circuit.checkpoints[1] as number);
    drive(lap, track, cp + 30, track.length - cp);
    expect(lap.state().lap).toBe(1);
    expect(lap.state().next).toBe(1);
  });

  it("counts a checkpoint the race moves a car past", () => {
    const { track, lap } = started();
    drive(lap, track, -12, 40);
    const cp = track.alongAt(map.circuit.checkpoints[1] as number);
    drive(lap, track, cp - 40, 20);
    lap.jump(cp + 30);
    expect(lap.state().next).toBe(2);
  });

  it("ignores the line crossed backwards", () => {
    const { track, lap } = started();
    drive(lap, track, 10, -30);
    drive(lap, track, -20, 40);
    expect(lap.state().lap).toBe(1);
  });

  it("warns after a second the wrong way and clears after half a second forward", () => {
    const { track, lap } = started();
    drive(lap, track, 200, -40);
    expect(lap.state().wrongWay).toBe(false);
    drive(lap, track, 160, -40);
    expect(lap.state().wrongWay).toBe(true);
    drive(lap, track, 120, 35);
    expect(lap.state().wrongWay).toBe(false);
  });

  it("keeps the clock running over a reset", async () => {
    const sim = await RaceSim.create(map);
    for (let i = 0; i < 300; i++) sim.step({ ...idle, throttle: 1 });
    const time = sim.state().lap.time;
    sim.step({ ...idle, reset: true });
    expect(sim.state().lap.time).toBeCloseTo(time + 1 / 60, 5);
  });

  it("ignores input during the countdown", async () => {
    const sim = await RaceSim.create(map);
    const from = sim.state().position.along;
    for (let i = 0; i < 179; i++) sim.step({ ...idle, throttle: 1 });
    expect(Math.abs(sim.state().position.along - from)).toBeLessThan(0.5);
  });
});

describe("a whole race", () => {
  it("drives laps with the scripted helper and never needs a reset", async () => {
    const sim = await RaceSim.create(map);
    const pilot = createAutopilot(sim.track, RACER);
    let resets = 0;
    let ticks = 0;
    while (sim.state().lap.lap < 3 && ticks < 60 * 120) {
      sim.step({ ...pilot(sim.state().car), reset: false });
      if (sim.state().respawned) resets++;
      ticks++;
    }
    const { lap } = sim.state();
    expect(lap.lap).toBe(3);
    expect(resets).toBe(0);
    expect(lap.best?.time).toBeLessThan(40);
  });

  it("gives the same result from the same inputs", async () => {
    const run = async () => {
      const sim = await RaceSim.create(map);
      for (let i = 0; i < 60 * 60; i++) {
        const steer = (i % 300) - 150 > 0 ? 0.4 : -0.1;
        sim.step({ throttle: 1, steer, handbrake: i % 400 > 370, reset: false });
      }
      return sim.hash();
    };
    expect(await run()).toBe(await run());
  });

  it("restarts on the grid with the countdown", async () => {
    const sim = await RaceSim.create(map);
    for (let i = 0; i < 400; i++) sim.step({ ...idle, throttle: 1 });
    sim.restart();
    expect(sim.state().lap).toMatchObject({ countdown: 3, time: 0, lap: 1 });
    expect(sim.state().car.speedKmh).toBeCloseTo(0, 5);
  });
});
