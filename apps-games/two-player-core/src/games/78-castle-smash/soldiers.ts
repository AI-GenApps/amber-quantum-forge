import type { Rng } from "@web-games/kit";
import {
  LANE_LENGTH,
  RANGE_MIN,
  RANGE_SPAN,
  SOLDIER_TYPES,
  SOLDIERS,
  SPAWN_COUNT,
  SPAWN_FIRST,
  SPAWN_INTERVAL,
  SPEED_CAP,
  SPEED_RISE,
  SPEED_RISE_TICKS,
  SPLASH_RADIUS,
  STEPS_PER_SECOND,
  WOBBLE,
} from "./constants";
import type { Soldier, Spawn } from "./types";

/** The whole spawn schedule, drawn once from the round seed so both lanes and both seats get the same luck. */
export const rollSchedule = (rng: Rng): readonly Spawn[] => {
  const weights = SOLDIER_TYPES.map((type) => SOLDIERS[type].weight);
  return Array.from({ length: SPAWN_COUNT }, () => ({
    type: rng.weighted(SOLDIER_TYPES, weights),
    wobble: rng.float(-WOBBLE, WOBBLE),
  }));
};

/** The step at which spawn number `index` appears. */
export const spawnTick = (index: number): number => SPAWN_FIRST + index * SPAWN_INTERVAL;

/** Walking speed multiplier at a step: +8% every 10 s, at most double. */
export const speedMultiplier = (tick: number): number =>
  Math.min(SPEED_CAP, 1 + SPEED_RISE * Math.floor(tick / SPEED_RISE_TICKS));

/** Lane units a soldier of this type walks in the step that ends at `tick`. */
export const stepLength = (type: Soldier["type"], tick: number): number =>
  (SOLDIERS[type].speed * speedMultiplier(tick)) / STEPS_PER_SECOND;

export const makeSoldier = (id: number, spawn: Spawn): Soldier => ({
  id,
  type: spawn.type,
  dist: LANE_LENGTH,
  hp: SOLDIERS[spawn.type].hp,
  wobble: spawn.wobble,
});

/** How far from its wall a ball lands for a charge power 0 to 1. */
export const rangeFor = (power: number): number => RANGE_MIN + RANGE_SPAN * power;

/** Power from the steps charged: full at `chargeTicks`, nothing under the dud limit. */
export const powerFor = (charge: number, chargeTicks: number, dudTicks: number): number =>
  charge < dudTicks ? 0 : Math.min(1, charge / chargeTicks);

/**
 * A soldier's distance `n` steps after `tick`, walked step by step exactly as `step` does. A
 * soldier that reaches the wall on the way gets 0 or less.
 */
export const projectDist = (soldier: Soldier, tick: number, n: number): number => {
  let dist = soldier.dist;
  for (let k = 1; k <= n && dist > 0; k += 1) dist -= stepLength(soldier.type, tick + k);
  return dist;
};

export const inSplash = (soldier: Soldier, landing: number): boolean =>
  Math.abs(soldier.dist - landing) <= SPLASH_RADIUS;
