/**
 * Otter Splash numbers. The pool is 100 units wide and 160 long, y growing downwards. Seat 1 plays
 * the bottom half and defends the end line at y = 160; seat 2 plays the top half and defends y = 0.
 * Time is in 60 Hz steps.
 */
export const POOL_W = 100;
export const POOL_H = 160;
export const HALF = POOL_H / 2;

export const SWIMMER_R = 7;
export const SWIMMER_MASS = 2;
/** Swimmer top speed and acceleration, in units per second and per second squared. */
export const SWIMMER_SPEED = 36;
export const SWIMMER_ACCEL = 120;
/** A swimmer's centre stays this far from the middle line, in its own half. */
export const MIDLINE_GAP = 4;
export const START_Y = { p1: 130, p2: 30 } as const;
export const START_X = 50;

export const BALL_R = 8;
export const BALL_MASS = 1;
export const BALL_DRAG = 0.9;
export const BALL_MAX_SPEED = 90;
/** A swimmer at 36 units per second sends a resting ball off at about 60. */
export const CONTACT_RESTITUTION = 0.67;
export const WALL_RESTITUTION = 0.85;

/** The splash dash: 2x speed for 0.25 s, then a 1.2 s cooldown. */
export const DASH_MULTIPLIER = 2;
export const DASH_TICKS = 15;
export const DASH_COOLDOWN_TICKS = 72;

/** 1.0 s into the round a seeded nudge of 8 units per second drifts the ball. */
export const NUDGE_TICK = 60;
export const NUDGE_SPEED = 8;
/** The nudge may lean sideways by up to this many units per second. */
export const NUDGE_SIDE = 4;

/** A round with no goal ends at 40 s; the seat the ball is farther from wins unless within 4 units. */
export const ROUND_TICKS = 2400;
export const DRAW_BAND = 4;
