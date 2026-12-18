/** All tuning for Boulder Leap. Lengths are points, times are fixed steps (60 a second). */
export const STEPS_PER_SECOND = 60;

/** The jump: airborne 0.55 s, up to 70 pt, then a 0.1 s recovery before the next one. */
export const JUMP_STEPS = 33;
export const JUMP_HEIGHT = 70;
export const RECOVER_STEPS = 6;
/** The runner is hit only while its height is below this. */
export const SAFE_HEIGHT = 40;
/** The curve exponent of the jump: small values give a boxy hop that hangs near the top. */
export const JUMP_SHAPE = 0.25;
/** The runner's x range, plus and minus. */
export const RUNNER_HALF = 20;

/** The lane is 360 pt wide with the runner in the middle: hazards enter 180 pt out. */
export const LANE_HALF = 180;

export interface HazardKind {
  /** Points a second at the start; it rises 10% every 20 s. */
  readonly speed: number;
  readonly radius: number;
}
export const HAZARD_KINDS = {
  boulder: { speed: 240, radius: 22 },
  critter: { speed: 340, radius: 16 },
} as const satisfies Record<string, HazardKind>;
export type HazardKindName = keyof typeof HAZARD_KINDS;
export const KIND_NAMES: readonly HazardKindName[] = ["boulder", "critter"];

/** The first hazard reaches the runner after 2 s. */
export const FIRST_ARRIVAL = 2 * STEPS_PER_SECOND;
/** The gap between two arrivals: 1.4 s at the start, 0.9 s from 40 s on (plus up to 0.3 s of seeded slack). */
export const GAP_START = Math.round(1.4 * STEPS_PER_SECOND);
export const GAP_END = Math.round(0.9 * STEPS_PER_SECOND);
export const GAP_SHRINK_STEPS = 40 * STEPS_PER_SECOND;
export const GAP_SLACK = Math.round(0.3 * STEPS_PER_SECOND);
/** Every 20 s hazards run 10% faster. */
export const SPEED_STEP_STEPS = 20 * STEPS_PER_SECOND;
export const SPEED_STEP_RISE = 0.1;
/** An arrow and a dust puff show 0.6 s before a hazard enters the lane. */
export const TELEGRAPH_STEPS = Math.round(0.6 * STEPS_PER_SECOND);
/** Hazards are made this far ahead of the clock. */
export const HORIZON_STEPS = 10 * STEPS_PER_SECOND;

/** A round that is still scoreless-and-alive at 60 s is drawn. */
export const ROUND_CAP = 60 * STEPS_PER_SECOND;
