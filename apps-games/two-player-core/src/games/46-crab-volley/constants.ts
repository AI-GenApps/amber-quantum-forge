/** Court, crab and ball numbers for game 46. World units; time is fixed steps of 1/60 s. */
export const STEPS_PER_SECOND = 60;
export const DT = 1 / STEPS_PER_SECOND;

export const COURT_W = 100;
export const COURT_L = 190;
/** The net runs across the court at this y; seat 1's half is y above it (95 to 190). */
export const NET_Y = 95;

export const CRAB_R = 9;
/** Ground distance within which a crab's claw reaches the ball. */
export const REACH = 10;
/** The same cap for a player's crab and a bot's. */
export const CRAB_SPEED = 90;
export const HIT_COOLDOWN_TICKS = 15;

export const GRAVITY = 70;
/** A crab hits only a ball lower than this. */
export const HIT_Z = 14;
/** A ball that crosses the net lower than this is a net fault. */
export const NET_Z = 12;
export const HIT_VZ = 38;
export const HIT_BASE_SPEED = 70;
export const HIT_RUN_SPEED = 40;
/** Sideways ball speed per unit of contact offset (ball x minus crab x). */
export const SIDE_FACTOR = 0.6;

export const TOSS_Z = 40;
export const PAUSE_TICKS = 72;
export const TARGET_POINTS = 5;
/** 150 s: the leader wins a stalled match, equal points draw it. */
export const GUARD_TICKS = 150 * STEPS_PER_SECOND;

/** A seat's crab starts at the middle of its half. */
export const START_X = COURT_W / 2;
export const START_Y = (NET_Y + COURT_L) / 2;
