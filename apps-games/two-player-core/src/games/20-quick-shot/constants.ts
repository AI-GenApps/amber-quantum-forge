/** Quick Shot numbers. Lengths are range points, times are fixed steps (60 a second). */
export const STEPS_PER_SECOND = 60;
/** The range is WIDTH wide and HEIGHT tall; heights count up from the bottom. */
export const WIDTH = 360;
export const HEIGHT = 300;
/** Height of each of the 4 rows of boards. */
export const ROWS = [45, 115, 185, 255] as const;
export const BIG_RADIUS = 30;
export const SMALL_RADIUS = 17;
export const BIG_POINTS = 1;
export const SMALL_POINTS = 2;
/** A shot hits a board whose centre is within radius + HIT_PAD of the locked point. */
export const HIT_PAD = 4;
/** Boards drift sideways at 30 points a second. */
export const DRIFT = 30 / STEPS_PER_SECOND;
/** A hit board comes back 0.6 s later. */
export const RESPAWN_TICKS = 36;
/** The sideways line sweeps in 1.4 s, the height line in 1.1 s (one way and back). */
export const SIDE_PERIOD = 84;
export const HEIGHT_PERIOD = 66;
/** A missed shot costs 0.4 s. */
export const RECOVERY_TICKS = 24;
/** A line left unlocked for 3 s locks itself. */
export const AUTO_LOCK_TICKS = 180;
export const WIN_POINTS = 10;
/** The round ends after 90 s of play. */
export const GUARD_TICKS = 90 * STEPS_PER_SECOND;
