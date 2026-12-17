import type { Seat } from "../../match/seats";
import {
  BALL_RAMP_TICKS,
  BALL_SPEED_END,
  BALL_SPEED_START,
  CENTRE_X,
  GAP_END_S,
  GAP_RAMP_TICKS,
  GAP_START_S,
  STEPS_PER_SECOND,
} from "./constants";
import { hullY } from "./geometry";
import type { Cannonball } from "./types";

const ramp = (tick: number, over: number): number => Math.min(1, tick / over);

/** Cannonball speed in units per second for a ball fired at `tick`: 60 rising to 110 over 60 s. */
export const ballSpeed = (tick: number): number =>
  BALL_SPEED_START + (BALL_SPEED_END - BALL_SPEED_START) * ramp(tick, BALL_RAMP_TICKS);

/** Seconds between shots at `tick`: 1.6 falling to 0.9 over 40 s. */
export const shotGapSeconds = (tick: number): number =>
  GAP_START_S + (GAP_END_S - GAP_START_S) * ramp(tick, GAP_RAMP_TICKS);

export const shotGapTicks = (tick: number, jitterSeconds: number): number =>
  Math.max(1, Math.round((shotGapSeconds(tick) + jitterSeconds) * STEPS_PER_SECOND));

/** A ball (velocity in units per second) leaving `shooter`'s cannon (middle of its hull) in a straight line at its target on the rival hull. */
export const fireBall = (id: number, shooter: Seat, targetX: number, tick: number): Cannonball => {
  const fromY = hullY(shooter);
  const toY = hullY(shooter === "p1" ? "p2" : "p1");
  const dx = targetX - CENTRE_X;
  const dy = toY - fromY;
  const length = Math.hypot(dx, dy);
  const speed = ballSpeed(tick);
  return {
    id,
    shooter,
    x: CENTRE_X,
    y: fromY,
    vx: (dx / length) * speed,
    vy: (dy / length) * speed,
    targetX,
  };
};

/** Where a ball (or a telegraphed shot) crosses the horizontal line `y`, or null if it never does. */
export const crossingX = (
  from: { x: number; y: number },
  to: { x: number; y: number },
  y: number,
): number | null => {
  if (to.y === from.y) return null;
  const f = (y - from.y) / (to.y - from.y);
  return f < 0 ? null : from.x + (to.x - from.x) * f;
};
