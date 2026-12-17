/** Bow Rush tuning. Lengths are lane points, times are fixed steps (60 a second). */
export const STEPS_PER_SECOND = 60;

/** The tuning table: the target goal and the guard time are playtest knobs. */
export const TUNING = {
  /** Targets a seat needs to win. */
  targetGoal: 70,
  /** After this many seconds the leader wins; equal counts go to sudden death. */
  guardSeconds: 120,
} as const;

export const LANE_WIDTH = 390;
/** The arrow hit test allows this much on top of the disc radius. */
export const HIT_SLACK = 4;
export const ARROW_SPEED = 900;
/** Points an arrow flies each step. */
export const ARROW_STEP = ARROW_SPEED / STEPS_PER_SECOND;
/** Steps the bow must be drawn before a release fires (0.30 s). */
export const LOAD_STEPS = 18;
/** Steps of lockout after a release that came too early (0.30 s). */
export const FIZZLE_STEPS = 18;
/** Steps the bow reloads after an arrow is gone (0.25 s). */
export const RELOAD_STEPS = 15;
/** Steps before a popped disc comes back at a lane edge (0.5 s). */
export const RESPAWN_STEPS = 30;
export const GUARD_STEPS = TUNING.guardSeconds * STEPS_PER_SECOND;

export interface RowSpec {
  /** Height of the row above the bow. */
  readonly height: number;
  readonly radius: number;
  /** Drift in points a second. */
  readonly speed: number;
  readonly gold: boolean;
  /** Targets a hit counts. */
  readonly value: number;
}

/** Three rows: a big disc, a smaller faster disc and a small gold disc worth two. */
export const ROWS: readonly RowSpec[] = [
  { height: 120, radius: 26, speed: 60, gold: false, value: 1 },
  { height: 200, radius: 22, speed: 90, gold: false, value: 1 },
  { height: 280, radius: 16, speed: 140, gold: true, value: 2 },
];

/** An arrow is gone once it has flown past the top row by one step. */
export const ARROW_RANGE = (ROWS[ROWS.length - 1]?.height ?? 0) + ARROW_STEP;
