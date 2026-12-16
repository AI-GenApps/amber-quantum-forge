import { LANE_WIDTH, ROWS } from "./constants";
import type { Disc } from "./types";

/** A float in [0, 1) from a seed and three counters: the same inputs always give the same value. */
export const unit = (seed: number, a: number, b: number, c: number): number => {
  let h = (seed ^ 0x9e3779b9) >>> 0;
  for (const part of [a, b, c]) {
    h = Math.imul(h ^ (part + 0x7f4a7c15), 0x85ebca6b) >>> 0;
    h ^= h >>> 13;
    h = Math.imul(h, 0xc2b2ae35) >>> 0;
    h ^= h >>> 16;
  }
  return (h >>> 0) / 0x100000000;
};

const spec = (row: number) => {
  const found = ROWS[row];
  if (!found) throw new Error(`bow rush: no row ${row}`);
  return found;
};

/** The disc a row starts with: anywhere across the lane, drifting either way. */
export const startDisc = (schedule: number, row: number): Disc => {
  const { radius } = spec(row);
  return {
    row,
    x: radius + unit(schedule, row, 0, 1) * (LANE_WIDTH - 2 * radius),
    dir: unit(schedule, row, 0, 2) < 0.5 ? 1 : -1,
    alive: true,
    respawnAt: 0,
    spawns: 0,
  };
};

/**
 * The disc that comes back after a pop: always at a lane edge, from the side the shared schedule
 * names for this row and this respawn. Both seats read the same schedule, so luck is equal.
 */
export const respawnDisc = (schedule: number, disc: Disc): Disc => {
  const { radius } = spec(disc.row);
  const spawns = disc.spawns + 1;
  const fromLeft = unit(schedule, disc.row, spawns, 3) < 0.5;
  return {
    row: disc.row,
    x: fromLeft ? radius : LANE_WIDTH - radius,
    dir: fromLeft ? 1 : -1,
    alive: true,
    respawnAt: 0,
    spawns,
  };
};

/** Where a disc is after `steps` more steps, bouncing between the lane edges. */
export const predictX = (
  x: number,
  dir: 1 | -1,
  speed: number,
  radius: number,
  steps: number,
): number => {
  const span = LANE_WIDTH - 2 * radius;
  const travelled = x - radius + dir * (speed / 60) * steps;
  const wrapped = ((travelled % (2 * span)) + 2 * span) % (2 * span);
  return radius + (wrapped <= span ? wrapped : 2 * span - wrapped);
};
