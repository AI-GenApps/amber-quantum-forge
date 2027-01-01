import { NEUTRAL_INPUT, quatFromForward } from "@city-drive/core";
import { describe, expect, it } from "vitest";
import fixtureJson from "../../content/maps/fixture-loop.json";
import { createAutopilot } from "../../src/car/autopilot";
import { RACER } from "../../src/car/spec";
import type { CityMap } from "../../src/map/format";
import { CATCH_UP } from "../../src/race/levels";
import { random } from "../../src/race/random";
import { TRAFFIC_SHAPES, Traffic } from "../../src/race/traffic";
import type { RaceSetup } from "../../src/race/types";
import { RaceSim } from "../../src/sim";
import { rightOf, Track } from "../../src/track/track";
import { city, race } from "./run";

const fixture = fixtureJson as unknown as CityMap;
const setup = (over: Partial<RaceSetup> = {}): RaceSetup => ({
  mode: "race",
  difficulty: "medium",
  seed: 7,
  laps: 3,
  ...over,
});
const idle = { ...NEUTRAL_INPUT, reset: false };

/** What only the race itself knows. */
const inside = (sim: RaceSim) =>
  (
    sim as unknown as {
      race: {
        rivals: {
          pace: number;
          car: { spec: unknown };
          input: { throttle: number; steer: number };
        }[];
      };
    }
  ).race;

describe("time trial", () => {
  // Recorded before rivals and traffic were added: a trial must drive exactly as it did.
  it.each([
    ["the test loop", fixture, "4dd52696-ed334ea7", "3285633b-a10c6bee"],
    ["Lower Manhattan", city, "a81709b1-4a3ececa", "a3a13a11-08bf4616"],
  ])("is unchanged on %s", async (_name, map, byHand, byHelper) => {
    const a = await RaceSim.create(map);
    for (let i = 0; i < 3600; i++) {
      const steer = (i % 300) - 150 > 0 ? 0.4 : -0.1;
      a.step({ throttle: 1, steer, handbrake: i % 400 > 370, reset: i === 2000 });
    }
    expect(a.hash()).toBe(byHand);
    const b = await RaceSim.create(map);
    const pilot = createAutopilot(b.track, RACER);
    for (let i = 0; i < 3600; i++) b.step({ ...pilot(b.state().car), reset: false });
    expect(b.hash()).toBe(byHelper);
    expect(b.state()).toMatchObject({ rivals: [], traffic: [], standings: [], finished: false });
    // And again after a race in the same simulation.
    b.restart(setup());
    b.restart(setup({ mode: "trial" }));
    for (let i = 0; i < 3600; i++) b.step({ ...pilot(b.state().car), reset: false });
    expect(b.state().rivals).toEqual([]);
  });
});

describe("a race", () => {
  it("lines up with the player last and the traffic well away", async () => {
    const sim = await RaceSim.create(city, setup({ difficulty: "hard" }));
    const { standings, rivals, traffic, car } = sim.state();
    expect(standings.map((s) => s.id)).toEqual(["vesper", "juno", "marlow", "player"]);
    expect(standings.map((s) => Math.round(s.distance))).toEqual([-12, -20, -28, -36]);
    expect(rivals).toHaveLength(3);
    expect(traffic).toHaveLength(10);
    for (const v of traffic) {
      const { along } = sim.track.locate(v.x, v.z);
      expect(along).toBeGreaterThanOrEqual(249);
      expect(along).toBeLessThanOrEqual(sim.track.length - 36 - 149);
    }
    for (const r of inside(sim).rivals) expect(r.car.spec).toBe(RACER);
    expect(car.position.y).toBeGreaterThan(0.5);
    expect(traffic.filter((v) => v.kind === "bus").length).toBeLessThanOrEqual(1);
    expect(traffic.filter((v) => v.kind === "truck").length).toBeLessThanOrEqual(2);
  });

  it("is the same race from the same seed and inputs, and another from another", async () => {
    const run = async (seed: number) => {
      const sim = await RaceSim.create(city, setup({ seed }));
      const pilot = sim.script("quick");
      for (let i = 0; i < 60 * 70; i++) sim.step({ ...pilot(), reset: i === 1500 });
      return sim;
    };
    const first = await run(3);
    expect((await run(3)).hash()).toBe(first.hash());
    expect((await run(4)).hash()).not.toBe(first.hash());
    const hash = first.hash();
    first.restart();
    const pilot = first.script("quick");
    for (let i = 0; i < 60 * 70; i++) first.step({ ...pilot(), reset: i === 1500 });
    expect(first.hash()).toBe(hash);
  });

  it("always gives the rivals a valid input and keeps catch-up within its limits", async () => {
    const sim = await RaceSim.create(city, setup({ difficulty: "easy" }));
    // The player stands still, so the rivals run far ahead and ease off.
    let slowest = 1;
    let fastest = 1;
    for (let i = 0; i < 60 * 100; i++) {
      sim.step(idle);
      for (const r of inside(sim).rivals) {
        expect(Number.isFinite(r.input.steer) && Math.abs(r.input.steer) <= 1).toBe(true);
        expect(Math.abs(r.input.throttle)).toBeLessThanOrEqual(1);
        slowest = Math.min(slowest, r.pace);
        fastest = Math.max(fastest, r.pace);
      }
    }
    expect(slowest).toBeLessThan(0.95);
    expect(slowest).toBeGreaterThanOrEqual(1 - CATCH_UP.ease - 1e-9);
    expect(fastest).toBeLessThanOrEqual(1.03);
  });

  it("lets the rivals finish when the player only stands, and stays open", async () => {
    const r = await race("medium", undefined, 2);
    const others = r.standings.filter((s) => s.id !== "player");
    expect(others.every((s) => s.finished !== undefined && !s.estimated)).toBe(true);
    expect(r.standings.find((s) => s.id === "player")).toMatchObject({ place: 4 });
    expect(r.outside).toBeLessThanOrEqual(0.3);
    expect(r.spacing).toBeGreaterThan(30);
  });

  it("gets every rival past a player parked across the first tight corner", async () => {
    const sim = await RaceSim.create(city, setup({ difficulty: "hard", seed: 222 }));
    const p = sim.track.at(640);
    const across = rightOf(p.tx, p.tz);
    const rivalsHome = () =>
      sim.state().standings.every((s) => s.id === "player" || s.finished !== undefined);
    for (let n = 0; n < 60 * 420 && !rivalsHome(); n++) {
      if (n === 600)
        sim.place({
          position: { x: p.x, y: 0.9, z: p.z },
          rotation: quatFromForward(across.x, across.z),
        });
      sim.step(idle);
    }
    expect(rivalsHome()).toBe(true);
    sim.dispose();
  });

  it("times the others out 20 s after the player, and drives the player gently on", async () => {
    const sim = await RaceSim.create(fixture, setup({ difficulty: "easy", laps: 1 }));
    const pilot = sim.script("expert");
    // A slow start for the rivals: they are put back again and again.
    const { rivals } = inside(sim) as unknown as { rivals: { pace: number }[] };
    for (let i = 0; i < 60 * 120 && !sim.state().finished; i++)
      sim.step({ ...pilot(), reset: false });
    expect(sim.state().finished).toBe(true);
    for (const r of rivals) r.pace = 0.93;
    const mine = sim.state().standings.find((s) => s.id === "player");
    expect(mine?.finished).toBeGreaterThan(0);
    for (let i = 0; i < 60 * 21; i++) sim.step({ ...idle, throttle: 1 });
    expect(sim.state().standings.every((s) => s.finished !== undefined)).toBe(true);
    expect(sim.state().car.speedKmh).toBeLessThan(110);
    expect(sim.state().standings.find((s) => s.id === "player")?.finished).toBe(mine?.finished);
  });

  it("puts a reset car on clear road, touching nothing, without gaining a place", async () => {
    const sim = await RaceSim.create(city, setup());
    for (let i = 0; i < 600; i++) sim.step({ ...idle, throttle: 1 });
    const before = sim.state().standings.find((s) => s.id === "player");
    sim.step({ ...idle, reset: true });
    expect(sim.state().respawned).toBe(true);
    expect(sim.state().car.speedKmh).toBeLessThan(5);
    const after = sim.state().standings.find((s) => s.id === "player");
    expect(after?.distance).toBeLessThanOrEqual((before?.distance ?? 0) + 1);
    for (const v of [...sim.state().traffic, ...sim.state().rivals.map((r) => r.car.position)]) {
      const d = Math.hypot(v.x - sim.state().car.position.x, v.z - sim.state().car.position.z);
      expect(d).toBeGreaterThan(6);
    }
  });

  it("costs little: ten traffic vehicles and three rivals", async () => {
    const r = await race("hard", "quick", 1);
    console.info(`race step: median ${r.median.toFixed(3)} ms, 95th ${r.p95.toFixed(3)} ms`);
    expect(r.median).toBeLessThan(0.3);
    expect(r.p95).toBeLessThan(0.8);
  });
});

describe("traffic", () => {
  it("never closes the road: a bus or truck leaves 5 m on one side everywhere", () => {
    const track = new Track(city.circuit);
    const traffic = new Traffic(track, 10, random(1));
    let narrowest = Number.POSITIVE_INFINITY;
    for (const kind of ["bus", "truck"] as const)
      for (const lane of [2.9, -2.9])
        for (let i = 0; i < track.count; i++) {
          const v = traffic.list[0];
          if (!v) throw new Error("no traffic");
          Object.assign(v, {
            kind,
            ...TRAFFIC_SHAPES[kind],
            along: track.alongAt(i),
            offset: lane,
            lane,
          });
          traffic.step([], 1 / 60);
          const p = track.locate(traffic.pose(v).x, traffic.pose(v).z);
          narrowest = Math.min(
            narrowest,
            Math.max(p.left + p.offset - v.halfWidth, p.right - p.offset - v.halfWidth),
          );
        }
    expect(narrowest).toBeGreaterThanOrEqual(5);
  });
});
