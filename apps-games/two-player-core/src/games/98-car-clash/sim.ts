import { otherSeat, type PerSeat, SEATS, type Seat } from "../../match/seats";
import {
  AIR_SPIN_KEEP,
  ANGULAR_DRAG,
  DRIVE_ACCEL,
  DRIVE_BRAKE,
  DRIVE_SPEED,
  DT,
  FLIP_SPEED,
  GRAVITY,
  HEAD_COOLDOWN_TICKS,
  HIT_SPEED,
  PLANK_DAMPING,
  PLANK_LOAD_GAIN,
  PLANK_MAX,
  PLANK_SPRING,
  SUB_DT,
  SUBSTEPS,
} from "./constants";
import {
  arenaContact,
  circlesOf,
  headingOf,
  type Pose,
  plankContact,
  type WorldCircle,
} from "./geometry";
import { type Body, resolvePair, resolveStatic } from "./solver";
import type { Car, CarEvent, Plank } from "./types";

/** A head hangs below the car's centre by at least this much when the car is upside down. */
const INVERTED = -0.5;

export interface StepResult {
  readonly cars: PerSeat<Car>;
  readonly plank: Plank;
  /** Seats that scored a head hit this step (both on a double hit). */
  readonly scored: readonly Seat[];
  readonly events: readonly CarEvent[];
}

const bodyOf = (car: Car): Body => ({
  x: car.x,
  y: car.y,
  a: car.a,
  vx: car.vx,
  vy: car.vy,
  w: car.w,
});

const poseOf = (body: Body, car: Car): Pose => ({
  x: body.x,
  y: body.y,
  a: body.a,
  facing: car.facing,
});

/** The drive: along the heading toward the top speed while a button is held, a gentle brake when not. */
const drive = (car: Car, body: Body): void => {
  if (!car.grounded) return;
  const h = headingOf({ x: body.x, y: body.y, a: body.a, facing: car.facing });
  const along = body.vx * h.x + body.vy * h.y;
  if (car.driving) {
    const gain = Math.min(DRIVE_ACCEL * DT, Math.max(0, DRIVE_SPEED - along));
    body.vx += h.x * gain;
    body.vy += h.y * gain;
  } else {
    const loss = Math.min(DRIVE_BRAKE * DT, Math.abs(along));
    const sign = along >= 0 ? 1 : -1;
    body.vx -= h.x * loss * sign;
    body.vy -= h.y * loss * sign;
  }
};

/**
 * One fixed step of both cars and the plank: drive, three substeps of gravity, surfaces and car
 * against car, then the plank's rocking and the head-hit tests.
 */
export const stepWorld = (cars: PerSeat<Car>, plank: Plank): StepResult => {
  const bodies: Record<Seat, Body> = { p1: bodyOf(cars.p1), p2: bodyOf(cars.p2) };
  const touched: Record<Seat, boolean> = { p1: false, p2: false };
  const scored = new Set<Seat>();
  const events = new Set<CarEvent>();
  const headTouch: Record<Seat, boolean> = { p1: false, p2: false };
  let load = 0;
  let angle = plank.angle;
  let spin = plank.spin;
  for (const seat of SEATS) {
    const car = cars[seat];
    drive(car, bodies[seat]);
    if (car.flip > 0 && !car.grounded) bodies[seat].w = -car.facing * FLIP_SPEED;
    else if (!car.grounded) bodies[seat].w *= AIR_SPIN_KEEP;
  }
  for (let sub = 0; sub < SUBSTEPS; sub += 1) {
    for (const seat of SEATS) {
      const body = bodies[seat];
      body.vy -= GRAVITY * SUB_DT;
      body.x += body.vx * SUB_DT;
      body.y += body.vy * SUB_DT;
      body.a += body.w * SUB_DT;
    }
    for (const seat of SEATS) {
      const body = bodies[seat];
      for (const circle of circlesOf(poseOf(body, cars[seat]))) {
        const arena = arenaContact(circle.x, circle.y, circle.r);
        const board = plankContact(angle, spin, circle.x, circle.y, circle.r);
        const surfaces = [arena, board];
        for (const surface of surfaces) {
          if (surface === null) continue;
          if (circle.kind === "wheel") touched[seat] = true;
          if (surface.plank) load += surface.arm;
          // A head on a floor, wall or the plank scores only when the car is upside down on it; an upright head against a surface is a bump.
          if (circle.kind === "head" && circle.ry < INVERTED) headTouch[seat] = true;
          resolveStatic(body, circle, surface);
        }
      }
    }
    const first = circlesOf(poseOf(bodies.p1, cars.p1));
    const second = circlesOf(poseOf(bodies.p2, cars.p2));
    for (const ca of first) {
      for (const cb of second) {
        const { closing } = resolvePair(bodies.p1, ca, bodies.p2, cb);
        if (closing === 0) continue;
        if (ca.kind === "head" && cb.kind === "head") events.add("bump");
        else if (closing >= HIT_SPEED && ca.kind === "head" && cars.p1.headCool === 0) {
          scored.add("p2");
        } else if (closing >= HIT_SPEED && cb.kind === "head" && cars.p2.headCool === 0) {
          scored.add("p1");
        } else events.add("bump");
      }
    }
  }
  // The plank follows the load on it through a damped spring, and levels out when empty.
  const target = Math.max(-PLANK_MAX, Math.min(PLANK_MAX, (-load / SUBSTEPS) * PLANK_LOAD_GAIN));
  spin += (PLANK_SPRING * (target - angle) - PLANK_DAMPING * spin) * DT;
  angle += spin * DT;
  if (Math.abs(angle) > PLANK_MAX) {
    angle = Math.sign(angle) * PLANK_MAX;
    spin = 0;
  }
  const next = {} as Record<Seat, Car>;
  for (const seat of SEATS) {
    const car = cars[seat];
    const body = bodies[seat];
    body.w *= 1 - ANGULAR_DRAG * DT;
    let headCool = Math.max(0, car.headCool - 1);
    if (headTouch[seat] && car.headCool === 0) {
      scored.add(otherSeat(seat));
      headCool = HEAD_COOLDOWN_TICKS;
    }
    next[seat] = {
      ...car,
      ...body,
      grounded: touched[seat],
      canFlip: touched[seat] ? true : car.canFlip,
      lock: Math.max(0, car.lock - 1),
      flip: touched[seat] ? 0 : Math.max(0, car.flip - 1),
      headCool,
    };
  }
  for (const seat of scored) {
    // A head struck by a body also starts the victim's cooldown, so one hit is one point.
    const victim = otherSeat(seat);
    next[victim] = { ...next[victim], headCool: HEAD_COOLDOWN_TICKS };
  }
  if (scored.size > 0) events.add("hit");
  return { cars: next, plank: { angle, spin }, scored: [...scored], events: [...events] };
};

export type { WorldCircle };
