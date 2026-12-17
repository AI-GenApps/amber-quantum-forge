import { createTimingBar, timingPosition } from "../../kits/aim";
import type { Seat } from "../../match/seats";
import {
  FIELD_HEIGHT,
  FIELD_WIDTH,
  HEADING_LIMIT,
  HEADING_PERIOD,
  LAUNCHER_Y,
  RAIL_CENTRE,
  RAIL_SWING,
  ROCKET_SPEED,
  WHEEL_PERIOD,
  WHEEL_RADIUS,
} from "./constants";
import type { Rocket } from "./types";

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** A wheel's x on its rail at a step: a sine, so a bot and a replay can predict it exactly. */
export const wheelX = (phase: number, tick: number): number =>
  RAIL_CENTRE + RAIL_SWING * Math.sin((2 * Math.PI * tick) / WHEEL_PERIOD + phase);

const headingBar = (start: number) =>
  createTimingBar({
    period: HEADING_PERIOD,
    center: 0.5,
    perfectWidth: 0.1,
    goodWidth: 0.2,
    startTick: start,
  });

/** The rocket heading in degrees at a step (a triangle wave from -50 to +50), for a sweep that starts at `start`. */
export const headingAt = (start: number, tick: number): number =>
  (timingPosition(headingBar(start), tick) * 2 - 1) * HEADING_LIMIT;

/** Unit direction of a rocket in the owner's own frame: straight up the screen, leaning right for a positive heading. */
export const aimDirection = (heading: number): Point => {
  const angle = (heading * Math.PI) / 180;
  return { x: Math.sin(angle), y: -Math.cos(angle) };
};

/** A new rocket leaving the rim of a wheel at (x, y) along `direction`. */
export const launchFrom = (id: number, seat: Seat, wheel: Point, direction: Point): Rocket => ({
  id,
  seat,
  x: wheel.x + direction.x * WHEEL_RADIUS,
  y: wheel.y + direction.y * WHEEL_RADIUS,
  vx: direction.x * ROCKET_SPEED,
  vy: direction.y * ROCKET_SPEED,
  bounced: false,
});

/** Where the world frame puts a point seen in a seat's own frame: seat 2's frame is turned half a turn. */
export const toWorld = (seat: Seat, point: Point): Point =>
  seat === "p1" ? point : { x: FIELD_WIDTH - point.x, y: FIELD_HEIGHT - point.y };

/** The same mapping read the other way (a half turn is its own inverse). */
export const toSeat = (...args: Parameters<typeof toWorld>): ReturnType<typeof toWorld> =>
  toWorld(...args);

/** The wheel of `seat` in the world frame at a step. */
export const wheelPoint = (seat: Seat, phase: number, tick: number): Point => ({
  x: wheelX(phase, tick),
  y: LAUNCHER_Y[seat],
});

/**
 * One step of flight in any frame. A side wall bounces the rocket once (the angle is mirrored); a
 * second wall contact, or leaving through the top or bottom, removes it (null).
 */
export const advanceRocket = <
  R extends { x: number; y: number; vx: number; vy: number; bounced: boolean },
>(
  rocket: R,
): R | null => {
  let { x, vx, bounced } = rocket;
  const y = rocket.y + rocket.vy;
  x += vx;
  if (x < 0 || x > FIELD_WIDTH) {
    if (bounced) return null;
    x = x < 0 ? -x : 2 * FIELD_WIDTH - x;
    vx = -vx;
    bounced = true;
  }
  if (y < 0 || y > FIELD_HEIGHT) return null;
  return { ...rocket, x, y, vx, bounced };
};

export const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

/** The direction a seat's rocket flies in the world frame: seat 2 shoots the other way. */
export const worldDirection = (seat: Seat, heading: number): Point => {
  const direction = aimDirection(heading);
  return seat === "p1" ? direction : { x: -direction.x, y: -direction.y };
};
