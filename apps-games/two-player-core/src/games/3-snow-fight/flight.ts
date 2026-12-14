import type { Point } from "../../input/geometry";
import { type AimInput, clamp, dragToAim } from "../../kits/aim/aim";
import { launchProjectile, type Projectile, stepProjectile } from "../../kits/aim/trajectory";
import {
  ANGLE_MAX,
  ANGLE_MIN,
  ARENA_WIDTH,
  GRAVITY,
  HIT_HEIGHT,
  HIT_RADIUS,
  LAUNCH_HEIGHT,
  MAX_FLIGHT_STEPS,
  MAX_PULL,
  MAX_SPEED,
  MIN_PULL,
  OWN_X,
  PREVIEW_EVERY,
  PREVIEW_SHARE,
  SPLASH_RADIUS,
  STEP_SECONDS,
} from "./constants";
import { ownBase, rivalBase, surfaceY } from "./terrain";
import type { Frame, Pull, ThrowEnd } from "./types";

const PHYSICS = { gravity: GRAVITY, wind: 0 } as const;

/** The aim a pull makes, or null when the pull is too short to throw. The thrower pulls back, the ball flies the other way. */
export const pullToAim = (pull: Pull): AimInput | null => {
  const drag = dragToAim(
    { x: 0, y: 0 },
    { x: pull.dx, y: pull.dy },
    {
      maxPull: MAX_PULL,
      minPull: MIN_PULL,
      limits: { minAngle: ANGLE_MIN, maxAngle: ANGLE_MAX },
    },
  );
  return drag.armed ? { angle: drag.angle, power: drag.power } : null;
};

/** The pull that makes `aim`, the inverse of `pullToAim`. */
export const aimToPull = (aim: AimInput): Pull => {
  const length = clamp(aim.power, 0, 1) * MAX_PULL;
  return { dx: -Math.cos(aim.angle) * length, dy: Math.sin(aim.angle) * length };
};

export const launchShell = (frame: Frame, aim: AimInput): Projectile =>
  launchProjectile({ x: OWN_X, y: frame.ownY - LAUNCH_HEIGHT }, aim, MAX_SPEED);

export const rivalCenter = (frame: Frame): Point => ({
  x: frame.rivalX,
  y: frame.rivalY - HIT_HEIGHT,
});

export interface Advance {
  readonly shell: Projectile;
  readonly end: ThrowEnd | null;
}

/** One fixed step of a ball, shared by the live throw, the preview and the bot. */
export const advance = (frame: Frame, shell: Projectile): Advance => {
  const next = stepProjectile(shell, PHYSICS, STEP_SECONDS);
  const { x, y } = next.pos;
  if (x < 0 || x > ARENA_WIDTH) return { shell: next, end: "out" };
  const target = rivalCenter(frame);
  if (Math.hypot(x - target.x, y - target.y) <= HIT_RADIUS) return { shell: next, end: "hit" };
  if (y >= surfaceY(frame, x)) return { shell: next, end: "ground" };
  return { shell: next, end: null };
};

export interface Summary {
  readonly end: ThrowEnd;
  readonly landing: Point;
  /** Closest the ball came to the centre of the rival's hit circle. */
  readonly closest: number;
  readonly steps: number;
  readonly points: readonly Point[];
}

/** Where a landing on the snow is worth damage: a splash near a base, in the thrower's frame. */
export const splashDamage = (frame: Frame, landing: Point): { rival: boolean; own: boolean } => ({
  rival:
    Math.hypot(landing.x - rivalBase(frame).x, landing.y - rivalBase(frame).y) <= SPLASH_RADIUS,
  own: Math.hypot(landing.x - ownBase(frame).x, landing.y - ownBase(frame).y) <= SPLASH_RADIUS,
});

/** Flies a throw to its end with the same step the live ball uses. Pure. `keepPoints` false skips the path (the bot flies thousands of throws). */
export const simulateThrow = (frame: Frame, aim: AimInput, keepPoints = true): Summary => {
  let shell = launchShell(frame, aim);
  const target = rivalCenter(frame);
  const points: Point[] = keepPoints ? [shell.pos] : [];
  let closest = Math.hypot(shell.pos.x - target.x, shell.pos.y - target.y);
  for (let steps = 1; steps <= MAX_FLIGHT_STEPS; steps += 1) {
    const result = advance(frame, shell);
    shell = result.shell;
    if (keepPoints) points.push(shell.pos);
    closest = Math.min(closest, Math.hypot(shell.pos.x - target.x, shell.pos.y - target.y));
    if (result.end !== null) {
      const landing =
        result.end === "ground" ? { x: shell.pos.x, y: surfaceY(frame, shell.pos.x) } : shell.pos;
      return { end: result.end, landing, closest, steps, points };
    }
  }
  return { end: "timeout", landing: shell.pos, closest, steps: MAX_FLIGHT_STEPS, points };
};

/** The dots a player sees while aiming: only the first 30% of the flight, thinned out. */
export const previewDots = (frame: Frame, aim: AimInput): readonly Point[] => {
  const flight = simulateThrow(frame, aim);
  const shown = Math.ceil(flight.steps * PREVIEW_SHARE);
  return flight.points.filter((_, index) => index <= shown && index % PREVIEW_EVERY === 0);
};
