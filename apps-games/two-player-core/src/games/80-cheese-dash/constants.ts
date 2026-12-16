/** All tuning for Cheese Dash. Lengths are world units, times are fixed steps (60 a second). */
export const YARD_W = 360;
export const YARD_H = 640;
export const STEPS_PER_SECOND = 60;

export const MOUSE_RADIUS = 14;
/** 150 units a second. */
export const RUN_SPEED = 150 / STEPS_PER_SECOND;
/** 120 degrees a second, clockwise on screen. */
export const TURN_RATE = 120 / STEPS_PER_SECOND;
/** A mouse stays this far from a wall. */
export const WALL_MARGIN = MOUSE_RADIUS;

export const CHEESE_RADIUS = 22;
/** A mouse picks the cheese up when the two bodies touch. */
export const PICKUP_DISTANCE = CHEESE_RADIUS + MOUSE_RADIUS;
export const CHEESE_MIN_FROM_MOUSE = 120;
export const CHEESE_MIN_FROM_WALL = 40;
/** Candidate spots tried for one cheese before the best one seen is taken. */
export const CHEESE_TRIES = 24;
/** A new cheese appears 0.6 s after one was taken. */
export const CHEESE_RESPAWN = 36;
/** An uncollected cheese moves after 12 s. */
export const CHEESE_STALE = 12 * STEPS_PER_SECOND;
export const CHEESE_TO_WIN = 5;

export const PAW_RADIUS = 40;
/** How far the head tip travels in from its wall. */
export const PAW_REACH = 210;
export const PAW_TELEGRAPH = 42;
export const PAW_REACH_STEPS = 24;
export const PAW_HOLD = 18;
export const PAW_RETRACT = 24;
export const PAW_TOTAL = PAW_TELEGRAPH + PAW_REACH_STEPS + PAW_HOLD + PAW_RETRACT;
export const PAW_MIN_Y = 60;
export const PAW_MAX_Y = YARD_H - 60;
export const PAW_FIRST_AT = 90;
export const PAW_GAP_EARLY = 3 * STEPS_PER_SECOND;
export const PAW_GAP_LATE = 96;
/** Cheese count of the leading seat at which the paw gap has shrunk to its minimum. */
export const PAW_GAP_FULL_AT = 4;
export const PAW_MAX_ALIVE = 2;
export const DAZE_STEPS = 90;

/** A stalled match ends after 150 s. */
export const GUARD_STEPS = 150 * STEPS_PER_SECOND;
