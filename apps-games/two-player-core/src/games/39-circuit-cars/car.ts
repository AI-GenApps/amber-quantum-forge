import type { Rng } from "@web-games/kit";
import { addCircle, createWorld, stepWorld } from "../../kits/physics";
import {
  ACCEL,
  BARRIER_BOUNCE,
  BARRIER_KEEP,
  BRAKE,
  CAR_BOUNCE,
  CAR_R,
  DEAD_ZONE,
  HALF_WIDTH,
  MAX_SPEED,
  SCRAPE,
  TURN_COST,
  TURN_DEG,
  TURN_SPEED_LOSS,
} from "./constants";
import { arcBetween, frameAt } from "./track";
import type { Car, Vec } from "./types";

const wrapAngle = (a: number): number => {
  let r = a;
  while (r > Math.PI) r -= 2 * Math.PI;
  while (r <= -Math.PI) r += 2 * Math.PI;
  return r;
};

/**
 * The car model for one step: the stick's direction is the heading to turn toward (at up to 150
 * degrees per second, less at speed, each turn costing speed) and its length is the throttle; the
 * speed approaches 38 times the throttle, braking harder than it accelerates. A let-go stick (no
 * direction, no throttle) just brakes. Returns the velocity the car carries this step.
 */
export const drive = (car: Car, stick: Vec): Car => {
  const length = Math.min(1, Math.hypot(stick.x, stick.y));
  const held = length >= DEAD_ZONE;
  let { heading, speed } = car;
  if (held) {
    const maxTurn =
      (((TURN_DEG * Math.PI) / 180) * (1 - (TURN_SPEED_LOSS * speed) / MAX_SPEED)) / 60;
    const want = wrapAngle(Math.atan2(stick.y, stick.x) - heading);
    const turn = Math.max(-maxTurn, Math.min(maxTurn, want));
    heading = wrapAngle(heading + turn);
    speed *= 1 - (TURN_COST * Math.abs(turn)) / (Math.PI / 4);
  }
  const target = held ? MAX_SPEED * length : 0;
  speed =
    target > speed ? Math.min(target, speed + ACCEL / 60) : Math.max(target, speed - BRAKE / 60);
  return { ...car, heading, speed };
};

/** Cars collide as circles (restitution 0.5); both are integrated by the kit in the same step. */
export const moveCars = (a: Car, b: Car, rng: Rng): { cars: [Car, Car]; touched: boolean } => {
  const world = createWorld({ seed: 0, rng });
  const make = (c: Car, label: string) =>
    addCircle(world, "dynamic", CAR_R, {
      x: c.x,
      y: c.y,
      vx: Math.cos(c.heading) * c.speed,
      vy: Math.sin(c.heading) * c.speed,
      label,
      restitution: CAR_BOUNCE,
      friction: 0,
    });
  const bodies = [make(a, "a"), make(b, "b")] as const;
  stepWorld(world);
  const touched = world.events.some((e) => e.kind === "hit");
  const out = ([a, b] as const).map((c, i) => {
    const body = bodies[i as 0 | 1];
    const speed = Math.hypot(body.vx, body.vy);
    // a bump turns the car to where it now travels; otherwise it keeps its heading
    const heading = touched && speed > 1e-6 ? Math.atan2(body.vy, body.vx) : c.heading;
    return { ...c, x: body.x, y: body.y, heading, speed };
  });
  return { cars: [out[0] as Car, out[1] as Car], touched };
};

/** A car pushed into a tyre barrier is put back on the track; a hard hit bounces off at 30% and costs 20% of the speed, a graze slides. */
export const barrier = (car: Car): Car => {
  const frame = frameAt(car.x, car.y);
  const limit = HALF_WIDTH - CAR_R;
  if (Math.abs(frame.lateral) <= limit) return car;
  const side = frame.lateral > 0 ? 1 : -1;
  const over = Math.abs(frame.lateral) - limit;
  const x = car.x - frame.nx * side * over;
  const y = car.y - frame.ny * side * over;
  const vx = Math.cos(car.heading) * car.speed;
  const vy = Math.sin(car.heading) * car.speed;
  const into = (vx * frame.nx + vy * frame.ny) * side;
  if (into <= 0) return { ...car, x, y };
  if (into < SCRAPE) {
    // a graze: slide along the barrier
    const sx = vx - into * frame.nx * side;
    const sy = vy - into * frame.ny * side;
    return { ...car, x, y, heading: Math.atan2(sy, sx), speed: Math.hypot(sx, sy) };
  }
  const rx = vx - (1 + BARRIER_BOUNCE) * into * frame.nx * side;
  const ry = vy - (1 + BARRIER_BOUNCE) * into * frame.ny * side;
  const speed = Math.hypot(rx, ry) * BARRIER_KEEP;
  return { ...car, x, y, heading: Math.atan2(ry, rx), speed };
};

/** The car's progress after a move: the arc it covered is added (backwards counts negative). */
export const advanceDist = (before: Car, after: Car): number =>
  before.dist + arcBetween(frameAt(before.x, before.y).s, frameAt(after.x, after.y).s);
