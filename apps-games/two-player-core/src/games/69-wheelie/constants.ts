/** All tuning for One-Wheel Wonder in one table. Angles are degrees, times are fixed steps (60 a second). */
export const STEPS_PER_SECOND = 60;
export const DT = 1 / STEPS_PER_SECOND;

/** Pitch physics: `w += (T*throttle - B*brake + K*(a - PIVOT) while up - D*w) * dt`. */
export const PHYSICS = {
  throttle: 120,
  brake: 120,
  /** How hard the nose drifts away from the pivot once the front wheel is up. */
  gravity: 3,
  drag: 2,
} as const;

/** The unstable balance point: below it the nose falls, above it the bike tips back. */
export const PIVOT = 45;
/** The front wheel is up from this angle. */
export const LIFT_ANGLE = 15;
/** The bike loops out and falls at this angle. */
export const LOOP_ANGLE = 75;

/** A seat has 5 s to get its wheel up, else its time is 0. */
export const LEAD_IN_STEPS = 5 * STEPS_PER_SECOND;
/** A wheelie scores at most 20 s. */
export const CAP_STEPS = 20 * STEPS_PER_SECOND;
/** A round lasts at most 25 s. */
export const ROUND_STEPS = 25 * STEPS_PER_SECOND;

/** Every 8 s the same seeded kick of 20 deg/s hits both bikes. */
export const GUST_EVERY = 8 * STEPS_PER_SECOND;
export const GUST_SIZE = 20;

/** Times within 0.05 s of each other draw the round. */
export const DRAW_WITHIN = 3;
