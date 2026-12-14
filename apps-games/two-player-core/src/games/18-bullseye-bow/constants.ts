/** Bullseye Bow tuning. Lengths are board units, times are fixed steps (60 a second). */
export const STEPS_PER_SECOND = 60;

export const FACE_RADIUS = 30;
/** Outer edge of each scoring ring, from the centre out, and the points it is worth. */
export const RINGS = [
  { edge: 6, points: 10 },
  { edge: 12, points: 8 },
  { edge: 18, points: 6 },
  { edge: 24, points: 4 },
  { edge: 30, points: 2 },
] as const;

/** Sight units per unit of finger movement, and the farthest the sight can be pulled from centre. */
export const SIGHT_GAIN = 0.5;
export const SIGHT_MAX = 36;
/** A drag shorter than this (finger units) is a cancelled shot. */
export const MIN_DRAG = 6;

/** Hand sway: half-width per axis when fresh and when tired, and the periods of its two waves. */
export const SWAY_FRESH = 5;
export const SWAY_TIRED = 10;
export const SWAY_X_STEPS = Math.round(1.7 * STEPS_PER_SECOND);
export const SWAY_Y_STEPS = Math.round(2.3 * STEPS_PER_SECOND);
/** Holding this long (4 s) brings the sway to its tired width. */
export const TIRED_STEPS = 4 * STEPS_PER_SECOND;
/** Holding this long (8 s) lets the arrow go by itself. */
export const AUTO_RELEASE_STEPS = 8 * STEPS_PER_SECOND;

/** Wind: strongest value, how far it may change between arrows (a share of the strongest) and push. */
export const WIND_MAX = 6;
export const WIND_CHANGE = 0.25;
export const WIND_PUSH = 0.9;

export const ENDS = 3;
export const ARROWS_PER_END = 2;
/** Arrows each seat shoots in the regulation match. */
export const ARROWS_EACH = ENDS * ARROWS_PER_END;
/** Shots in the regulation match: every arrow of both seats. */
export const REGULATION_SHOTS = ARROWS_EACH * 2;
/** Sudden death rounds, one arrow each, before a draw. */
export const SUDDEN_ROUNDS = 3;
export const MAX_SHOTS = REGULATION_SHOTS + SUDDEN_ROUNDS * 2;
/** Steps of the result beat after an arrow (0.8 s), and after the last arrow of an end. */
export const BEAT_STEPS = 48;
export const END_BEAT_STEPS = 96;
