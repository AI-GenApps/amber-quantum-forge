import { createCar, createPhysicsWorld, quatFromForward } from "@city-drive/core";
import { Racer } from "../../src/car/racer";
import { RACER } from "../../src/car/spec";
import type { MapCircuit } from "../../src/map/format";
import { Track } from "../../src/track/track";

const DEG = 180 / Math.PI;

/** One side of a huge square runs up the z axis, with walls far beyond anything the tests reach. */
const LINE = [
  [0, -20000],
  [0, -10000],
  [0, 0],
  [0, 10000],
  [0, 20000],
  [20000, 20000],
  [20000, -20000],
];
const each = <T>(value: T) => LINE.map(() => value);
const OPEN_ROAD: MapCircuit = {
  id: "open",
  name: "Open",
  line: LINE.flatMap(([x = 0, z = 0]) => [x * 100, z * 100]),
  left: each(500000),
  right: each(500000),
  leftEdge: each(1),
  rightEdge: each(1),
  shade: each(0),
  checkpoints: [2, 5],
  streets: [{ from: 0, name: "Open" }],
};

/** The car alone on endless flat ground, heading +z. */
export async function flatCar() {
  const physics = await createPhysicsWorld();
  physics.addGround(30000);
  const track = new Track(OPEN_ROAD);
  const car = createCar(physics, RACER, {
    position: { x: 0, y: 0.9, z: 0 },
    rotation: quatFromForward(0, 1),
  });
  const racer = new Racer(physics, car, track);
  const step = (throttle: number, steer = 0, handbrake = false) => {
    const state = car.state();
    racer.applyInput(
      { throttle, steer, handbrake },
      state,
      track.locate(state.position.x, state.position.z),
    );
    physics.step();
    return car.state();
  };
  const run = (seconds: number, throttle: number, steer = 0, handbrake = false) => {
    for (let i = 0; i < Math.round(seconds * 60); i++) step(throttle, steer, handbrake);
    return car.state();
  };
  run(0.5, 0);
  /** Full throttle until the speed is reached; returns the seconds it took. */
  const accelerate = (kmh: number) => {
    let ticks = 0;
    while (step(1).speedKmh < kmh) if (++ticks > 3600) throw new Error(`never reached ${kmh}`);
    return (ticks + 1) / 60;
  };
  return { physics, car, racer, step, run, accelerate };
}

export const speedOf = (v: { x: number; z: number }) => Math.sqrt(v.x * v.x + v.z * v.z);

/** Compass angle of a direction in degrees. */
export const headingOf = (v: { x: number; z: number }) => Math.atan2(v.x, v.z) * DEG;

export const turnBetween = (a: number, b: number) => ((((b - a + 180) % 360) + 360) % 360) - 180;
