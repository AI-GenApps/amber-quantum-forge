/**
 * Beetle Ball numbers. The arena is 100 wide and 160 high (y grows downward). Distances are arena
 * units, speeds are units per second (the physics kit's unit), durations are 60 Hz steps.
 */
export const ARENA_W = 100;
export const ARENA_H = 160;

export const BEETLE_R = 5;
export const BEETLE_MASS = 1;
/** Beetle against beetle or wall: a soft bounce, no damage. */
export const BEETLE_BOUNCE = 0.3;
export const BEETLE_SPEED = 36;
/** About 0.15 s to full speed: the most the velocity changes per step, in units per second. */
export const ACCEL_PER_TICK = BEETLE_SPEED / 9;

export const BALL_R = 6;
export const BALL_MASS = 2.5;
export const BALL_DAMPING = 1.2;
export const BALL_BOUNCE = 0.8;
export const BALL_MAX_SPEED = 70;

/** Seat 1's base is the bottom strip, seat 2's the top strip; the corners belong to the mites. */
export const BASE_LINE = { p1: 148, p2: 12 } as const;
export const BASE_LEFT = 16;
export const BASE_RIGHT = 84;

export const START = {
  p1: { x: 50, y: 120 },
  p2: { x: 50, y: 40 },
} as const;
export const BALL_START = { x: 50, y: 80 } as const;

export const MITES = [
  { x: 8, y: 8 },
  { x: 92, y: 8 },
  { x: 8, y: 152 },
  { x: 92, y: 152 },
] as const;
/** A beetle whose centre comes this close to a mite is scared. */
export const WARN_R = 16;
/** A scared beetle cannot steer for 1.0 s and is shoved this far out of the warning radius. */
export const STUN_TICKS = 60;
export const SHOVE = 8;

/** One second after the round starts the ball gets a nudge of this speed (units per second). */
export const NUDGE_AT = 60;
export const NUDGE_SPEED = 6;

/** A round still undecided after 40 s goes to the seat whose base the ball is nearer to. */
export const ROUND_TICKS = 2400;
/** Ball distances to the two bases closer than this make the round a drawn replay. */
export const DRAW_MARGIN = 4;
