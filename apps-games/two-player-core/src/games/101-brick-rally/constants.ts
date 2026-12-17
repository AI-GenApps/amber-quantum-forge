/**
 * Brick Rally in world units, y growing downwards. Seat 1's paddle is at the bottom (y 150) and
 * its end line is y = 160; seat 2 is at the top (paddle y 10, end line y 0). Every view is turned
 * into the seat's own frame (own paddle at the bottom), so one bot and one view serve both seats.
 */
export const WIDTH = 100;
export const HEIGHT = 160;
export const CENTER_X = WIDTH / 2;
export const CENTER_Y = HEIGHT / 2;

export const PADDLE_HW = 9;
export const PADDLE_HH = 2;
export const PADDLE_Y = 150;
export const PADDLE_MIN_X = 9;
export const PADDLE_MAX_X = 91;
/** Paddle top speed in units per second, the same for people and bots. */
export const PADDLE_SPEED = 120;
/** The last 1.5 units at each end of a paddle are its cap. */
export const CAP_WIDTH = 1.5;
export const CAP_BONUS = 1.1;

export const BALL_RADIUS = 2.5;
export const START_SPEED = 70;
export const MAX_SPEED = 110;
export const SPEED_GAIN = 1.03;
/** A paddle sends the ball out at up to 55 degrees from the vertical. */
export const MAX_ANGLE = (55 * Math.PI) / 180;
/** The serve angle is drawn within 20 degrees of the vertical. */
export const SERVE_ANGLE = (20 * Math.PI) / 180;
/** After a bounce off a brick the ball keeps at least this share of its speed along y, so it cannot stall. */
export const MIN_VERTICAL = 0.25;

export const BRICK_HW = 8;
export const BRICK_HH = 3;
export const BRICK_LAYOUT: readonly { x: number; y: number; hits: number }[] = [
  { x: 22, y: 70, hits: 2 },
  { x: 50, y: 70, hits: 1 },
  { x: 78, y: 70, hits: 1 },
  { x: 50, y: 80, hits: 1 },
  { x: 22, y: 90, hits: 1 },
  { x: 50, y: 90, hits: 1 },
  { x: 78, y: 90, hits: 2 },
];
/** Steps before the cluster rebuilds (3 s). */
export const REBUILD_TICKS = 3 * 60;

/** A ball that missed comes back after 1 s at 40 units/s and ramps to its normal speed over 3 s. */
export const RESPAWN_TICKS = 60;
export const RESPAWN_SPEED = 40;
export const RAMP_TICKS = 3 * 60;
/** The two lanes a ball is served from: the gaps beside the middle brick. */
export const LANES: readonly [number, number] = [36, 64];

export const TARGET_POINTS = 5;
/** The guard: 150 s. */
export const GUARD_TICKS = 150 * 60;
export const DT = 1 / 60;
