/** Tuning for Cab Dash. Distances are metres along the road, times are fixed steps (60 a second). */
export const STEPS_PER_SECOND = 60;
export const DT = 1 / STEPS_PER_SECOND;

export const LANES = 3;
/** The finish line (a tuning knob; a clean race takes about 40 s). */
export const FINISH = 1200;

/** Speed: 10 m/s a second up to 30 m/s, then 0.4 m/s a second to the cap. */
export const LAUNCH_ACCEL = 10;
export const CRUISE_SPEED = 30;
export const CRUISE_ACCEL = 0.4;
export const SPEED_CAP = 55;
export const CRASH_KEEP = 0.3;

export const LANE_TICKS = Math.round(0.18 * STEPS_PER_SECOND);
export const JUMP_TICKS = Math.round(0.55 * STEPS_PER_SECOND);
export const JUMP_REST_TICKS = Math.round(0.4 * STEPS_PER_SECOND);
export const STUMBLE_TICKS = Math.round(0.4 * STEPS_PER_SECOND);

export const CAB_LENGTH = 4;
export const CAR_LENGTH = 4;
/** Where the first row of cars stands, and the gap between rows. */
export const FIRST_ROW = 60;
export const ROW_GAP_MIN = 30;
export const ROW_GAP_MAX = 60;
/** The chance that a row has two cars rather than one (never three). */
export const DOUBLE_ROW_CHANCE = 0.5;

/** The race is stopped after 75 s. */
export const GUARD_TICKS = 75 * STEPS_PER_SECOND;
/** The view shows this many upcoming rows. */
export const VIEW_ROWS = 8;
