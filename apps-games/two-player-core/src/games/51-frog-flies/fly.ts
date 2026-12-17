import type { Rng } from "@web-games/kit";
import { FLY_BOX, FLY_HOME, FLY_PER_TICK, RESPAWN_TICKS, TURN_MAX, TURN_MIN } from "./constants";
import type { Fly, Mover } from "./types";

/** One step of straight flight, bouncing gently off the fly's box. Pure, so a bot can extrapolate with it. */
export const bounceMove = (m: Mover): Mover => {
  let { x, y, vx, vy } = m;
  x += vx;
  y += vy;
  if (x < FLY_BOX.left) [x, vx] = [FLY_BOX.left, Math.abs(vx)];
  if (x > FLY_BOX.right) [x, vx] = [FLY_BOX.right, -Math.abs(vx)];
  if (y < FLY_BOX.top) [y, vy] = [FLY_BOX.top, Math.abs(vy)];
  if (y > FLY_BOX.bottom) [y, vy] = [FLY_BOX.bottom, -Math.abs(vy)];
  return { x, y, vx, vy };
};

/** Where a mover is after `ticks` steps of straight flight with bounces (no change of heading). */
export const flyAfter = (m: Mover, ticks: number): Mover => {
  let next = m;
  for (let i = 0; i < ticks; i += 1) next = bounceMove(next);
  return next;
};

const newHeading = (rng: Rng): { vx: number; vy: number; turnIn: number } => {
  const angle = rng.float(0, 2 * Math.PI);
  return {
    vx: Math.cos(angle) * FLY_PER_TICK,
    vy: Math.sin(angle) * FLY_PER_TICK,
    turnIn: rng.range(TURN_MIN, TURN_MAX),
  };
};

/** The fly at the start of a round, or when it comes back: at the centre with a fresh heading. */
export const spawnFly = (rng: Rng): Fly => ({ ...FLY_HOME, ...newHeading(rng), respawn: 0 });

/** A caught fly: out of the meadow until it respawns. */
export const caughtFly = (fly: Fly): Fly => ({ ...fly, respawn: RESPAWN_TICKS });

/** One fixed step of the fly: the respawn countdown, or flight with a seeded change of heading. */
export const stepFly = (fly: Fly, rng: Rng): Fly => {
  if (fly.respawn > 0)
    return fly.respawn === 1 ? spawnFly(rng) : { ...fly, respawn: fly.respawn - 1 };
  const moved = bounceMove(fly);
  if (fly.turnIn > 1) return { ...moved, turnIn: fly.turnIn - 1, respawn: 0 };
  return { x: moved.x, y: moved.y, ...newHeading(rng), respawn: 0 };
};
