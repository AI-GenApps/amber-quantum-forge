import type { Rng } from "@web-games/kit";
import {
  CURRENT_SPEED,
  FLIP_MAX_TICKS,
  FLIP_MIN_TICKS,
  FLIP_STREAM,
  START_STREAM,
  START_X_MAX,
  START_X_MIN,
} from "./constants";

/** The seeded start x of the balls, shared by both tanks. */
export const buildStarts = (rng: Rng): number[] =>
  Array.from(
    { length: START_STREAM },
    () => Math.round(rng.float(START_X_MIN, START_X_MAX) * 10) / 10,
  );

/** Cumulative steps at which the current turns: a seeded 3 to 5 s between turns. */
export const buildFlips = (rng: Rng): number[] => {
  let at = 0;
  return Array.from({ length: FLIP_STREAM }, () => {
    at += rng.range(FLIP_MIN_TICKS, FLIP_MAX_TICKS);
    return at;
  });
};

/** The turns that have happened by `tick`. */
const turnsBy = (flips: readonly number[], tick: number): number => {
  let n = 0;
  while (n < flips.length && (flips[n] as number) <= tick) n += 1;
  return n;
};

/** The sideways speed of the water at `tick`, in units per second (positive pushes right). */
export const currentAt = (flips: readonly number[], sign: 1 | -1, tick: number): number =>
  turnsBy(flips, tick) % 2 === 0 ? sign * CURRENT_SPEED : -sign * CURRENT_SPEED;

/** Steps until the next turn (the rest of the last stretch once the list runs out). */
export const turnsIn = (flips: readonly number[], tick: number): number => {
  const next = flips[turnsBy(flips, tick)];
  return next === undefined ? Number.MAX_SAFE_INTEGER : next - tick;
};
