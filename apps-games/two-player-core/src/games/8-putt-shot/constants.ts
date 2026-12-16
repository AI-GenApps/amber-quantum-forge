/** Fixed step, seconds. The core runs 60 steps a second. */
export const STEP_SECONDS = 1 / 60;
/** Physics substeps per step: keeps a fast ball from tunnelling through a thin wall. */
export const SUBSTEPS = 2;
export const SUBSTEP_SECONDS = STEP_SECONDS / SUBSTEPS;

export const BALL_RADIUS = 1.8;
/** Distance between samples of a side course's ground profile. */
export const SAMPLE_STEP = 2;

/** Ten seconds to aim before the try is lost. */
export const AIM_LIMIT_TICKS = 600;
/** Steps a hole card stays on screen. */
export const CARD_TICKS = 120;
/** A flight that is still going after this many steps is ended where the ball is. */
export const MAX_FLIGHT_TICKS = 1800;

/** A pull shorter than this (in points) is cancelled; this much pull is full power. */
export const PULL_MIN = 8;
export const PULL_MAX = 56;
/** The guide ring radius of the angle-power input, in points. */
export const FINGER_RADIUS = 40;
/** Angle used before the finger has set one, degrees above horizontal. */
export const DEFAULT_ANGLE_DEG = 45;

/** Charge meter: up in 1.1 s and down in 1.1 s. */
export const CHARGE_TICKS = 66;
/** A press shorter than 0.15 s is cancelled. */
export const MIN_HOLD_TICKS = 9;

/** Side plane: a bounce slower than this (normal speed) settles into a roll. */
export const REST_BOUNCE = 6;
/** Side plane: a slope change sharper than this (radians) turns a roll into a hop. */
export const KINK = 0.5;
/** Side plane: a ball this close to the ground at the cup mouth counts as at the cup. */
export const MOUTH_REACH = 0.8;

/** Top plane: a ball that moves less than this in `STALL_TICKS` steps is stuck. */
export const STALL_TICKS = 300;
export const STALL_DISTANCE = 3;
export const NUDGE_DISTANCE = 3;

/** Points for a kick-points hole by kicks used (1, 2, 3). */
export const KICK_POINTS = [3, 2, 1] as const;

/** A charged kick weaker than this is treated as no kick. */
export const MIN_POWER = 0.05;
/** Steps between trail dots and the most dots kept. */
export const TRAIL_EVERY = 3;
export const TRAIL_MAX = 60;

/** Vector length. Faster than `Math.hypot`, which the physics loops call millions of times. */
export const norm = (x: number, y: number): number => Math.sqrt(x * x + y * y);
