/** Sea, boat, shield and cannon numbers for game 41. World units; time is fixed steps of 1/60 s. */
export const STEPS_PER_SECOND = 60;
export const DT = 1 / STEPS_PER_SECOND;

export const SEA_W = 100;
export const SEA_H = 160;
export const CENTRE_X = SEA_W / 2;

export const HULL_W = 56;
/** The hull's front line: the bottom boat at y = 156, the top boat at y = 4. */
export const HULL_FRONT = 4;
export const HULL_X_MIN = CENTRE_X - HULL_W / 2;
export const HULL_X_MAX = CENTRE_X + HULL_W / 2;

export const SHIELD_W = 22;
export const SHIELD_THICK = 5;
/** The shield rides this far in front of the hull. */
export const SHIELD_GAP = 14;
/** The same cap for a player's shield and a bot's. */
export const SHIELD_SPEED = 140;
export const SHIELD_STEP = SHIELD_SPEED * DT;
export const SHIELD_MIN_X = SHIELD_W / 2;
export const SHIELD_MAX_X = SEA_W - SHIELD_W / 2;
export const BALL_R = 2.5;

/** Seconds of warning: the cannon flashes and shows its heading. */
export const TELEGRAPH_TICKS = Math.round(0.4 * STEPS_PER_SECOND);

export const BALL_SPEED_START = 60;
export const BALL_SPEED_END = 110;
export const BALL_RAMP_TICKS = 60 * STEPS_PER_SECOND;

export const GAP_START_S = 1.6;
export const GAP_END_S = 0.9;
export const GAP_RAMP_TICKS = 40 * STEPS_PER_SECOND;
/** The first shot of each boat, in steps after the round starts. */
export const FIRST_SHOT_TICKS = Math.round(GAP_START_S * STEPS_PER_SECOND);
/** Each gap is stretched or shortened by up to this many seconds (seeded). */
export const GAP_JITTER_S = 0.15;

export const TARGET_HITS = 10;
/** A tie at the target is replayed from this many hits each, for one more hit. */
export const REPLAY_HITS = 8;
export const GUARD_TICKS = 90 * STEPS_PER_SECOND;
/** Shots drawn from the seed for each boat; more than 90 s of fire can use. */
export const SHOT_BUDGET = 120;
