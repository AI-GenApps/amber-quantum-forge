/** Tuning for Spinner Bowl. World frame: bowl centre at the origin, y grows upward, units are bowl units. */
export const STEPS_PER_SECOND = 60;
export const DT = 1 / STEPS_PER_SECOND;

export const BOWL_RADIUS = 70;
export const SPINNER_RADIUS = 7;
/** Seat 1 starts at (0, -START_OFFSET) toward the bottom, seat 2 at (0, START_OFFSET). */
export const START_OFFSET = 30;

export const STEER_ACCEL = 220;
export const SPEED_CAP = 60;
export const FRICTION = 30;
/** The bowl's pull toward the centre at the rim (0 at the centre, linear in the distance). */
export const SLOPE_AT_RIM = 18;
export const RESTITUTION = 0.9;

/** The squeeze: after 12 s the radius shrinks linearly from 70 to 45 over 8 s. */
export const SQUEEZE_START = 12 * STEPS_PER_SECOND;
export const SQUEEZE_TICKS = 8 * STEPS_PER_SECOND;
export const MIN_RADIUS = 45;
/** Hard guard: a round still running after 30 s ends (the spinner nearer the rim falls). */
export const GUARD_TICKS = 30 * STEPS_PER_SECOND;

export const STICK_TOLERANCE = 1e-6;
