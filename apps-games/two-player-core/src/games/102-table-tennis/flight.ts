import {
  HIT_BOOST,
  MAX_BALL_SPEED,
  MIN_BALL_SPEED,
  RALLY_BOOST,
  RALLY_HITS,
  SPIN_GAIN,
  SPIN_KEEP_PER_SECOND,
  SPIN_MAX,
  SPIN_TURN_DEGREES,
  TABLE_WIDTH,
} from "./constants";
import type { Ball } from "./types";

export const STEP_SECONDS = 1 / 60;
const SPIN_KEEP_PER_STEP = SPIN_KEEP_PER_SECOND ** STEP_SECONDS;
const TURN_PER_SPIN_STEP = (SPIN_TURN_DEGREES * Math.PI * STEP_SECONDS) / 180;

export const clamp = (value: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, value));

/**
 * The ball over `fraction` of a step: the heading turns by spin, spin fades, then it moves. A pure
 * function of the ball alone; the rules and the bot both use it, so the bot can read the curve.
 */
export const flyBall = (ball: Ball, fraction = 1): Ball => {
  const turn = ball.spin * TURN_PER_SPIN_STEP * fraction;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const vx = ball.vx * cos - ball.vy * sin;
  const vy = ball.vx * sin + ball.vy * cos;
  return {
    x: ball.x + vx * STEP_SECONDS * fraction,
    y: ball.y + vy * STEP_SECONDS * fraction,
    vx,
    vy,
    spin: ball.spin * SPIN_KEEP_PER_STEP ** fraction,
  };
};

/** Where the ball is when it first reaches `y`, flying up to `limit` steps; null if it never does. */
export const ballAtY = (
  ball: Ball,
  y: number,
  limit = 400,
): { readonly ball: Ball; readonly steps: number } | null => {
  let current = ball;
  const goingDown = y >= ball.y;
  for (let steps = 1; steps <= limit; steps += 1) {
    const next = flyBall(current);
    if (goingDown ? next.y >= y : next.y <= y) {
      const share = (y - current.y) / (next.y - current.y || 1);
      return { ball: flyBall(current, clamp(share, 0, 1)), steps };
    }
    current = next;
  }
  return null;
};

/** The speed a ball leaves a racket with: its own speed plus the racket's push, faster in a long rally. */
export const returnSpeed = (
  incoming: number,
  racketAlongNormal: number,
  rallyHits: number,
): number =>
  clamp(
    (incoming + HIT_BOOST * Math.max(0, racketAlongNormal)) *
      (rallyHits > RALLY_HITS ? RALLY_BOOST : 1),
    MIN_BALL_SPEED,
    MAX_BALL_SPEED,
  );

/** The spin after a hit: what the ball had plus the racket's speed along the contact tangent. */
export const spinFromSwing = (current: number, tangentSpeed: number): number =>
  clamp(current + SPIN_GAIN * tangentSpeed, -SPIN_MAX, SPIN_MAX);

/**
 * Where a ball flying toward y = 0 crosses that line, or null if it leaves through a side first
 * (or never gets there). The bot uses it to aim a return; the rules use the same flight.
 */
export const endCrossing = (ball: Ball, limit = 400): { x: number; steps: number } | null => {
  let current = ball;
  for (let steps = 1; steps <= limit; steps += 1) {
    current = flyBall(current);
    if (current.x < 0 || current.x > TABLE_WIDTH) return null;
    if (current.y <= 0) return { x: current.x, steps };
  }
  return null;
};
