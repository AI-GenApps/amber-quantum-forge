/**
 * Flow Hoops numbers. Each seat has its own tank, 100 units wide and 80 high, drawn upright in the
 * seat's frame (y grows downward, the seat's buttons sit under the bottom wall). Time is in 60 Hz steps.
 */
export const TANK_W = 100;
export const TANK_H = 80;

export const BALL_R = 4;
/** The sink toward the bottom (units per second squared) and the water drag (per second). */
export const SINK = 10;
export const DRAG = 1.1;
export const WALL_RESTITUTION = 0.5;
/** A new ball appears at the bottom edge at a seeded x in this range. */
export const START_X_MIN = 20;
export const START_X_MAX = 80;
export const START_Y = TANK_H - BALL_R;

/** The hoop: a rim line at y = 36 with an opening between two rim-end circles. */
export const RIM_Y = 36;
export const RIM_LEFT = 42;
export const RIM_RIGHT = 58;
export const RIM_R = 2;
export const HOOP_X = (RIM_LEFT + RIM_RIGHT) / 2;

/** The sideways drift of the water, and how long it lasts before it turns (3 to 5 s). */
export const CURRENT_SPEED = 6;
export const FLIP_MIN_TICKS = 180;
export const FLIP_MAX_TICKS = 300;

/** A push from the left button sends the ball up and to the right; the right button mirrors it. */
export const PUSH_X = 9;
export const PUSH_Y = -16;
/** Steps before the same button works again (0.12 s). */
export const COOLDOWN_TICKS = 7;

/** A scored ball is replaced 0.6 s later; a ball lying on the bottom for 3 s is put back. */
export const NEXT_BALL_TICKS = 36;
export const REST_TICKS = 180;
export const REST_BAND = 0.5;

/** Balls through the hoop that win, and the 120 s guard that ends a stalled match. */
export const TARGET_POINTS = 15;
export const GUARD_TICKS = 7200;
/** Balls drawn waiting at the tank edge (only drawn). */
export const WAITING_BALLS = 4;

/** Seeded streams, long enough for the guard: ball starts and current turns. */
export const START_STREAM = 64;
export const FLIP_STREAM = 48;
