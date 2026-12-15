/** Pitch, piece and turn numbers for game 27. World units; time is fixed steps of 1/60 s. */
export const STEPS_PER_SECOND = 60;
export const DT = 1 / STEPS_PER_SECOND;

export const PITCH_W = 100;
export const PITCH_H = 180;
/** Goal mouth: 34 wide, centred, with a net pocket 8 deep behind the goal line. */
export const GOAL_X0 = 33;
export const GOAL_X1 = 67;
export const GOAL_DEPTH = 8;
/** Seat 1 defends the goal on the line y = 180 (bottom), seat 2 the goal on y = 0 (top). */
export const GOAL_LINE_LOW = PITCH_H;
export const GOAL_LINE_HIGH = 0;

export const DISC_R = 6;
export const BALL_R = 3.5;
export const DISC_MASS = 3;
export const BALL_MASS = 1;
export const WALL_BOUNCE = 0.8;
/** The physics kit takes the larger restitution of two bodies, so a piece also rebounds at this value off a wall. */
export const PIECE_BOUNCE = 0.9;
/** Linear damping per second plus a constant deceleration in units per second squared. */
export const DAMPING = 0.5;
export const DECEL = 18;
/** A piece slower than this is at rest. */
export const REST_SPEED = 3;
export const MAX_SPEED = 420;
export const SUBSTEPS = 1;

/** The pull (finger travel back from the disc) in units: shorter is a cancelled flick, longer is full power. */
export const MIN_PULL = 8;
export const MAX_PULL = 40;
/** Launch speed at full power, units per second. */
export const FLICK_SPEED = 240;

export const DISCS_PER_SEAT = 5;
export const AIM_TICKS = 10 * STEPS_PER_SECOND;
export const SLIDE_TICKS = 7 * STEPS_PER_SECOND;
export const BEAT_TICKS = 24;
/** A disc resting inside a goal is moved to this many units before the goal line at the next settle. */
export const NUDGE = 8;

export const TARGET_GOALS = 3;
export const REGULATION_FLICKS = 12;
export const EXTRA_FLICKS = 4;
export const KICKOFF_BALL = { x: PITCH_W / 2, y: PITCH_H / 2 } as const;
