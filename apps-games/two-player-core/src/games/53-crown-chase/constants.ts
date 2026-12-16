/** Crown Chase numbers. Distances are yard units, time is in 60 Hz steps. */
export const YARD_W = 100;
export const YARD_H = 160;
/** Runner radius. */
export const RUNNER_R = 4;
/** Top speed in units per second, and while holding the crown. */
export const SPEED = 40;
export const HOLD_SPEED = 36;
/** About 0.12 s to full speed: the most the velocity changes per step, in units per second. */
export const ACCEL_PER_TICK = SPEED / 7.2;

export const START = {
  p1: { x: 50, y: 130 },
  p2: { x: 50, y: 30 },
} as const;
export const CROWN_AT = { x: 50, y: 80 } as const;

/** A runner closer than this to the crown on the ground picks it up. */
export const PICKUP_R = 6;
/** The seat without the crown steals it when it touches the holder this close. */
export const TOUCH_R = 8;
/** After a steal the new holder cannot lose it, and the old holder cannot steal it back, this long. */
export const GRACE_TICKS = 60;
/** Banked hold time that wins a round: 15 s. */
export const GOAL_TICKS = 900;
/** A round still undecided after 60 s goes to the seat with more banked time. */
export const GUARD_TICKS = 3600;

/** Eight obstacles: four rolled for one half, turned half a turn for the other. */
export const ROLLED_OBSTACLES = 4;
/** Open water around the starts and the crown, and the narrowest pocket anywhere (surface to surface). */
export const START_CLEARANCE = 12;
export const MIN_POCKET = 14;
export const BUSH_R_MIN = 5;
export const BUSH_R_MAX = 8;
export const BOX_HALF_MIN = 4.5;
export const BOX_HALF_MAX = 7;
