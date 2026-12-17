/** Dart Board tuning. Lengths are board units, times are fixed steps (60 a second). */
export const STEPS_PER_SECOND = 60;

/** Edges of the rings from the centre out (board units). */
export const BULL_EDGE = 1.6;
export const OUTER_BULL_EDGE = 4;
export const SINGLE_INNER_EDGE = 22;
export const TREBLE_EDGE = 25;
export const SINGLE_OUTER_EDGE = 36;
export const BOARD_RADIUS = 40;

export const BULL_POINTS = 50;
export const OUTER_BULL_POINTS = 25;

/** Our own ring order, clockwise from the top. Twenty sectors of 18 degrees. */
export const SECTOR_ORDER = [
  20, 3, 14, 7, 18, 1, 12, 9, 16, 5, 19, 2, 11, 8, 15, 4, 17, 6, 13, 10,
] as const;
export const SECTOR_COUNT = SECTOR_ORDER.length;

/** The countdown: where a seat starts, darts in a turn, and rounds before the lower score wins. */
export const START_SCORE = 301;
export const DARTS_PER_TURN = 3;
export const MAX_ROUNDS = 12;
/** Sudden death attempts (one dart each, closest to the bull) before a draw. */
export const SUDDEN_ATTEMPTS = 3;
/** Every dart a match can hold: all regulation darts of both seats plus the sudden death ones. */
export const MAX_THROWS = MAX_ROUNDS * 2 * DARTS_PER_TURN + SUDDEN_ATTEMPTS * 2;

/**
 * Sight units per unit of finger movement. The shell draws the crosshair `SIGHT_FLOAT` points above
 * the finger so the hand does not hide it; that is a view offset, the core works in sight units.
 */
export const SIGHT_GAIN = 0.6;
export const SIGHT_FLOAT = 18;
export const SIGHT_MAX = 50;
/** A drag shorter than this (finger units) is a cancelled throw. */
export const MIN_DRAG = 6;

/** Hand sway: half-width per axis when fresh and when tired, and the periods of its two waves. */
export const SWAY_FRESH = 1.8;
export const SWAY_TIRED = 4;
export const SWAY_X_STEPS = Math.round(1.5 * STEPS_PER_SECOND);
export const SWAY_Y_STEPS = Math.round(2.1 * STEPS_PER_SECOND);
/** Holding this long (4 s) brings the sway to its tired width. */
export const TIRED_STEPS = 4 * STEPS_PER_SECOND;
/** Holding this long (8 s) lets the dart go by itself. */
export const AUTO_RELEASE_STEPS = 8 * STEPS_PER_SECOND;

/** Result beat after a dart (0.8 s) and the longer tally after the last dart of a turn. */
export const BEAT_STEPS = 48;
export const TALLY_STEPS = 84;
