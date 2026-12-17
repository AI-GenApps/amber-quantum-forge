import type { Point } from "../../input/geometry";
import { type AimInput, aimVelocity } from "./aim";

/** Forces on a flying projectile. Gravity pulls down the screen, wind pushes sideways. */
export interface Physics {
  /** Downward acceleration, units per second squared. */
  readonly gravity: number;
  /** Sideways acceleration from the wind, positive to the right. */
  readonly wind: number;
  /** Linear air drag, 1/s. Zero for none. */
  readonly drag?: number;
}

export interface Projectile {
  readonly pos: Point;
  readonly vel: Point;
}

/** One semi-implicit Euler step. The preview and the real flight both use it, so they agree. */
export const stepProjectile = (p: Projectile, physics: Physics, dt: number): Projectile => {
  const drag = physics.drag ?? 0;
  const vx = p.vel.x + (physics.wind - drag * p.vel.x) * dt;
  const vy = p.vel.y + (physics.gravity - drag * p.vel.y) * dt;
  return { pos: { x: p.pos.x + vx * dt, y: p.pos.y + vy * dt }, vel: { x: vx, y: vy } };
};

export const launchProjectile = (origin: Point, aim: AimInput, maxSpeed: number): Projectile => ({
  pos: origin,
  vel: aimVelocity(aim, maxSpeed),
});

export interface FlightBounds {
  readonly minX: number;
  readonly maxX: number;
  /** The shot lands when it falls to or below this y (the ground). */
  readonly groundY: number;
}

/** Why a simulated flight stopped. A `stop` callback can add its own reasons. */
export type FlightEnd = "ground" | "out" | "steps" | (string & {});

export interface FlightOptions {
  readonly origin: Point;
  readonly aim: AimInput;
  /** Launch speed at full power, units per second. */
  readonly maxSpeed: number;
  readonly physics: Physics;
  /** Seconds per step. Fixed, so the same shot always flies the same way. */
  readonly dt: number;
  /** Hard limit on steps; a shot that has not landed by then ends as "steps". */
  readonly maxSteps: number;
  readonly bounds: FlightBounds;
  /** Called after each step with the new position; return a label to end the flight there. */
  readonly stop?: (pos: Point, step: number) => string | null;
}

export interface Flight {
  /** The start and the position after every step. */
  readonly points: readonly Point[];
  readonly end: FlightEnd;
  /** Where it ended; on the ground the point is moved onto the ground line. */
  readonly landing: Point;
  readonly steps: number;
}

const groundPoint = (from: Point, to: Point, groundY: number): Point => {
  const span = to.y - from.y;
  const t = span === 0 ? 1 : clampUnit((groundY - from.y) / span);
  return { x: from.x + (to.x - from.x) * t, y: groundY };
};

const clampUnit = (value: number): number => Math.min(1, Math.max(0, value));

/** Flies a shot to its end. Pure: the same options always give the same flight. */
export const simulateFlight = (options: FlightOptions): Flight => {
  const { bounds, physics, dt } = options;
  if (!(dt > 0)) throw new Error("simulateFlight: dt must be positive");
  let p = launchProjectile(options.origin, options.aim, options.maxSpeed);
  const points: Point[] = [p.pos];
  for (let step = 1; step <= options.maxSteps; step += 1) {
    const previous = p.pos;
    p = stepProjectile(p, physics, dt);
    if (p.pos.y >= bounds.groundY && p.vel.y > 0) {
      const landing = groundPoint(previous, p.pos, bounds.groundY);
      points.push(landing);
      return { points, end: "ground", landing, steps: step };
    }
    points.push(p.pos);
    if (p.pos.x < bounds.minX || p.pos.x > bounds.maxX) {
      return { points, end: "out", landing: p.pos, steps: step };
    }
    const reason = options.stop?.(p.pos, step) ?? null;
    if (reason !== null) return { points, end: reason, landing: p.pos, steps: step };
  }
  return { points, end: "steps", landing: p.pos, steps: options.maxSteps };
};

export interface PreviewOptions extends FlightOptions {
  /** Keep every n-th point so the dotted line is light to draw. Default 3. */
  readonly every?: number;
  /** Show at most this many dots, so a hard game can reveal only the start of the arc. */
  readonly maxDots?: number;
}

/** The dotted preview line: a thinned-out flight, cut after `maxDots`. */
export const previewTrajectory = (options: PreviewOptions): readonly Point[] => {
  const every = Math.max(1, Math.floor(options.every ?? 3));
  const flight = simulateFlight(options);
  const dots = flight.points.filter(
    (_, index) => index % every === 0 || index === flight.points.length - 1,
  );
  return options.maxDots === undefined ? dots : dots.slice(0, Math.max(0, options.maxDots));
};

/** The angle (radians) that sends a shot at `speed` over `dx` by `dy` in still air, or null if out of reach. */
export const solveLaunchAngle = (
  dx: number,
  dy: number,
  speed: number,
  gravity: number,
  high = false,
): number | null => {
  if (!(speed > 0) || !(gravity > 0) || dx === 0) return null;
  // Work in a frame where up is positive: target is dx right and `-dy` up.
  const up = -dy;
  const v2 = speed * speed;
  const root = v2 * v2 - gravity * (gravity * dx * dx + 2 * up * v2);
  if (root < 0) return null;
  const sign = high ? 1 : -1;
  const tan = (v2 + sign * Math.sqrt(root)) / (gravity * Math.abs(dx));
  const angle = Math.atan(tan);
  return dx > 0 ? angle : Math.PI - angle;
};
