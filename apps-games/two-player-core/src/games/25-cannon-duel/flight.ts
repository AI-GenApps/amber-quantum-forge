import type { Point } from "../../input/geometry";
import { type AimInput, angleToDirection } from "../../kits/aim/aim";
import { launchProjectile, type Projectile, stepProjectile } from "../../kits/aim/trajectory";
import { windForSeatFrame } from "../../kits/aim/wind";
import type { Seat } from "../../match/seats";
import {
  ARENA_WIDTH,
  CANNON_Y,
  GRAVITY,
  HIT_RADIUS,
  MAX_FLIGHT_STEPS,
  MAX_SPEED,
  MUZZLE_LENGTH,
  OWN_CANNON_X,
  RIVAL_CANNON_X,
  STEP_SECONDS,
} from "./constants";
import { ridgeForSeat, surfaceY } from "./terrain";
import type { CannonState, ShotEnd, ShotFrame } from "./types";

export const OWN_CANNON: Point = { x: OWN_CANNON_X, y: CANNON_Y };
export const RIVAL_CANNON: Point = { x: RIVAL_CANNON_X, y: CANNON_Y };

/** The ridge and wind a shooter flies through, in the shooter's own frame. */
export const frameFor = (state: Pick<CannonState, "ridge" | "wind">, seat: Seat): ShotFrame => ({
  ridge: ridgeForSeat(state.ridge, seat),
  wind: windForSeatFrame(state.wind, seat).accel,
});

/** The shell as it leaves the barrel. */
export const launchShell = (aim: AimInput): Projectile => {
  const dir = angleToDirection(aim.angle);
  const origin = {
    x: OWN_CANNON.x + dir.x * MUZZLE_LENGTH,
    y: OWN_CANNON.y + dir.y * MUZZLE_LENGTH,
  };
  return launchProjectile(origin, aim, MAX_SPEED);
};

export interface FlightStep {
  readonly shell: Projectile;
  readonly end: ShotEnd | null;
  /** Where the shell is for drawing; on the ground it sits on the surface. */
  readonly point: Point;
}

/**
 * One fixed step of a flight: the live game and the bot's planner both call this, so a plan and a
 * shot always agree. The end is a hit on the rival's circle, leaving the arena, or the ground.
 */
export const flyStep = (shell: Projectile, frame: ShotFrame): FlightStep => {
  const next = stepProjectile(shell, { gravity: GRAVITY, wind: frame.wind }, STEP_SECONDS);
  const { x, y } = next.pos;
  if (Math.hypot(x - RIVAL_CANNON.x, y - RIVAL_CANNON.y) <= HIT_RADIUS) {
    return { shell: next, end: "hit", point: next.pos };
  }
  if (x < 0 || x > ARENA_WIDTH) return { shell: next, end: "out", point: next.pos };
  const ground = surfaceY(frame.ridge, x);
  if (y >= ground) return { shell: next, end: "ground", point: { x, y: ground } };
  return { shell: next, end: null, point: next.pos };
};

export interface ShotSummary {
  readonly end: ShotEnd;
  readonly landing: Point;
  /** Closest the shell came to `target`. */
  readonly closest: number;
}

/** Flies a whole shot without keeping the path: for the bot to compare candidates. */
export const summariseShot = (
  frame: ShotFrame,
  aim: AimInput,
  target: Point = RIVAL_CANNON,
): ShotSummary => {
  let shell = launchShell(aim);
  let closest = Math.hypot(shell.pos.x - target.x, shell.pos.y - target.y);
  for (let step = 1; step <= MAX_FLIGHT_STEPS; step += 1) {
    const result = flyStep(shell, frame);
    shell = result.shell;
    closest = Math.min(closest, Math.hypot(result.point.x - target.x, result.point.y - target.y));
    if (result.end !== null) return { end: result.end, landing: result.point, closest };
  }
  return { end: "timeout", landing: shell.pos, closest };
};
