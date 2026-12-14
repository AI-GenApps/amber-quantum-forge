/** Spot Kicks numbers. Times are fixed steps (60 a second). */
export const STEPS_PER_SECOND = 60;
/** Both seats have 4 s from the whistle to lock a zone. */
export const COMMIT_TICKS = 4 * STEPS_PER_SECOND;
/** The run-up and dive animation after both locked (1.2 s). */
export const REVEAL_TICKS = 72;
/** The result beat before the next kick (0.8 s). */
export const RESULT_TICKS = 48;
/** A seat wins with this many goals and a lead after a completed pair of kicks. */
export const GOALS_TO_WIN = 5;
/** After this many pairs the leader wins; level goals is a draw. */
export const MAX_PAIRS = 12;
export const ZONES = ["L", "C", "R"] as const;
