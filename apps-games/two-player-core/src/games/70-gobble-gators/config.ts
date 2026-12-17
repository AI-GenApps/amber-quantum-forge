/** Numbers for game 70. All durations are fixed steps (60 per second); lengths are table units. */

/** First seat to this many points wins. */
export const POINTS_TO_WIN = 50;
/** The pool, in table units: 360 wide, 640 tall. Seat 1's half is the bottom (y at or below the line). */
export const TABLE_WIDTH = 360;
export const TABLE_HEIGHT = 640;
export const CENTRE_Y = TABLE_HEIGHT / 2;
/** A ball is about 44 units across. */
export const BALL_RADIUS = 22;
/** The finger hit area around a ball, for the view layer. */
export const HIT_RADIUS = 36;
/** At most this many balls on the table. */
export const MAX_BALLS = 14;
/** A ball every 0.42 s, give or take 0.1 s. */
export const SPAWN_MIN_TICKS = 19;
export const SPAWN_MAX_TICKS = 31;
/** The first ball rolls out 0.5 s after the countdown. */
export const FIRST_SPAWN_TICKS = 30;
/** Roll-out speed in units per step, and how much of it is left after each step. */
export const ROLL_MIN_SPEED = 3;
export const ROLL_MAX_SPEED = 12;
export const FRICTION = 0.96;
/** Below this speed a ball is at rest. */
export const REST_SPEED = 0.15;
/** How much speed a wall bounce keeps. */
export const WALL_BOUNCE = 0.8;
/** An uneaten ball disappears after 8 s. */
export const BALL_LIFE_TICKS = 480;
/** The neck shoots out in 8 steps and pulls back in 8 steps. */
export const NECK_OUT_TICKS = 8;
export const NECK_BACK_TICKS = 8;
export const NECK_TICKS = NECK_OUT_TICKS + NECK_BACK_TICKS;
/** An eaten ball flashes its value for 0.5 s. */
export const FLASH_TICKS = 30;
/** Points for a ball of the seat's own colour, and for the rival's. */
export const OWN_POINTS = 2;
export const RIVAL_POINTS = -1;
