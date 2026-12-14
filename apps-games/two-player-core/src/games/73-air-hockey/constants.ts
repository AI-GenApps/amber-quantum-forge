/**
 * The rink in world units, y growing downwards. Seat 1 sits at the bottom and defends the goal at
 * y = HEIGHT; seat 2 defends the goal at y = 0. Everything a seat sees is turned into its own frame
 * (own goal at the bottom), so one bot and one view serve both seats.
 */
export const WIDTH = 100;
export const HEIGHT = 190;
export const HALF = HEIGHT / 2;
export const MOUTH = 36;
export const MOUTH_LEFT = (WIDTH - MOUTH) / 2;
export const MOUTH_RIGHT = (WIDTH + MOUTH) / 2;
export const PUCK_RADIUS = 4;
export const PADDLE_RADIUS = 7.5;
/** Paddle top speed in units per second, the same for people and bots. */
export const PADDLE_SPEED = 260;
/** Puck top speed in units per second. */
export const PUCK_MAX_SPEED = 320;
export const WALL_RESTITUTION = 0.94;
/** Linear drag: about 0.4 per cent of the speed per fixed step. */
export const PUCK_DAMPING = 0.24;
/** Steps a puck may lie in a half untouched by that seat's paddle (7 s) before it is re-served. */
export const STALL_TICKS = 420;
/** How far in front of the centre line the puck rests at a serve, and after a stall re-serve. */
export const SERVE_OFFSET = 22;
export const RESERVE_OFFSET = 14;
export const RESERVE_SPEED = 18;
export const PADDLE_HOME_Y = 160;
