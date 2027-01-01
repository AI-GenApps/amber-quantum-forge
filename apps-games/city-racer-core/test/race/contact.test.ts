import { createCar, createPhysicsWorld, quatFromForward, uprightness } from "@city-drive/core";
import { describe, expect, it } from "vitest";
import { Racer } from "../../src/car/racer";
import { RACER } from "../../src/car/spec";
import { Lap } from "../../src/lap/lap";
import type { MapCircuit } from "../../src/map/format";
import { groundOnlyWheels, Race } from "../../src/race/race";
import { TRAFFIC_SHAPES } from "../../src/race/traffic";
import type { TrafficKind } from "../../src/race/types";
import { Track } from "../../src/track/track";

/** A huge square whose first side runs up the z axis, 30 m wide. */
const LINE = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
  .flatMap((i) => [[0, i * 400]])
  .concat([
    [2000, 3600],
    [2000, 0],
  ]);
const each = <T>(value: T) => LINE.map(() => value);
const ROAD: MapCircuit = {
  id: "open",
  name: "Open",
  line: LINE.flatMap(([x = 0, z = 0]) => [x * 100, z * 100]),
  left: each(1500),
  right: each(1500),
  leftEdge: each(1),
  rightEdge: each(1),
  shade: each(0),
  checkpoints: [0, 5],
  streets: [{ from: 0, name: "Open" }],
};

interface Start {
  x?: number;
  z: number;
  kmh: number;
  /** Heading off the road, degrees to the left (+x). */
  angle?: number;
}

/** The player and one rival or one vehicle on an open road, thrown at each other for a second. */
async function crash(mine: Start, other: Start & { kind?: TrafficKind }) {
  const physics = await createPhysicsWorld();
  physics.addGround();
  groundOnlyWheels(physics);
  const track = new Track(ROAD);
  const car = createCar(physics, RACER, { position: { x: 0, y: 0.9, z: 0 } });
  const racer = new Racer(physics, car, track);
  const race = new Race(
    physics,
    track,
    { mode: "race", difficulty: "easy", seed: 1, laps: 3 },
    { car, racer, lap: new Lap(track) },
  );
  // Everyone not in the crash is out of the way.
  for (const r of race.rivals.slice(other.kind ? 0 : 1)) r.ghost = 1e9;
  for (const [i, v] of race.traffic.list.entries())
    Object.assign(v, { along: 2000 + i * 200, speed: 0, cruise: 0 });
  const place = (entry: typeof race.player, start: Start) => {
    const rad = ((start.angle ?? 0) * Math.PI) / 180;
    const d = { x: Math.sin(rad), z: Math.cos(rad) };
    entry.car.respawn({
      position: { x: start.x ?? 0, y: 0.86, z: start.z },
      rotation: quatFromForward(d.x, d.z),
    });
    entry.racer.reset();
    const speed = start.kmh / 3.6;
    physics.world
      .getRigidBody(entry.car.bodyHandle)
      .setLinvel({ x: d.x * speed, y: 0, z: d.z * speed }, true);
  };
  place(race.player, mine);
  const rival = race.rivals[0];
  const vehicle = race.traffic.list[0];
  if (!rival || !vehicle) throw new Error("no one to hit");
  if (other.kind) {
    // The road runs along +z, so along is z; right of it is -x.
    Object.assign(vehicle, {
      kind: other.kind,
      ...TRAFFIC_SHAPES[other.kind],
      along: other.z,
      offset: -(other.x ?? 0),
      lane: -(other.x ?? 0),
      speed: other.kmh / 3.6,
      cruise: other.kmh / 3.6,
    });
  } else place(rival, other);
  const cars = other.kind ? [race.player] : [race.player, rival];
  let highest = 0;
  let upright = 1;
  let hits = 0;
  for (let i = 0; i < 60; i++) {
    for (const entry of cars) {
      entry.state = entry.car.state();
      entry.position = track.locate(entry.state.position.x, entry.state.position.z);
      entry.racer.applyInput(
        { throttle: 0.3, steer: 0, handbrake: false },
        entry.state,
        entry.position,
      );
    }
    race.traffic.step([], physics.dt);
    physics.step();
    race.solve();
    hits += race.contacts.length;
    for (const entry of cars) {
      const s = entry.car.state();
      highest = Math.max(highest, s.position.y);
      upright = Math.min(upright, uprightness(s.rotation));
    }
  }
  const result = cars.map((entry) => {
    const b = entry.racer.box();
    return { kmh: Math.sqrt(b.vx ** 2 + b.vz ** 2) * 3.6, off: (Math.acos(b.fz) * 180) / Math.PI };
  });
  if (other.kind) result.push({ kmh: vehicle.speed * 3.6, off: 0 });
  physics.dispose();
  return { result, highest, upright, hits };
}

describe("contacts between vehicles", () => {
  it.each([
    ["into the back of a slower car", { z: 20, kmh: 180 }, { z: 28, kmh: 120 }, [147, 156]],
    ["the same, off to one side", { z: 20, kmh: 180 }, { x: 0.9, z: 28, kmh: 120 }, [146, 154]],
    ["a rub", { z: 20, kmh: 150, angle: 8 }, { x: 2.6, z: 20, kmh: 150 }, [146, 152]],
    ["into a saloon", { z: 20, kmh: 200 }, { kind: "saloon" as const, z: 35, kmh: 50 }, [108, 129]],
    // The design measured 62 with a 4,000 kg bus; it settled on 3,000 kg, which leaves more speed.
    ["into a bus", { z: 20, kmh: 200 }, { kind: "bus" as const, z: 35, kmh: 40 }, [84]],
    ["square into a car standing across", { z: 20, kmh: 100 }, { z: 30, kmh: 0, angle: 90 }, [22]],
  ])("%s", async (_name, mine, other, expected) => {
    const { result, highest, upright, hits } = await crash(mine, other);
    console.info(
      _name,
      result.map((r) => `${r.kmh.toFixed(0)} km/h ${r.off.toFixed(0)} deg`),
    );
    expect(hits).toBeGreaterThan(0);
    for (const [i, kmh] of expected.entries())
      expect(Math.abs((result[i]?.kmh ?? 0) - kmh)).toBeLessThanOrEqual(15);
    if (!_name.startsWith("square")) for (const r of result) expect(r.off).toBeLessThanOrEqual(25);
    expect(highest).toBeLessThanOrEqual(1.1);
    expect(upright).toBeGreaterThan(0.95);
  });
});
