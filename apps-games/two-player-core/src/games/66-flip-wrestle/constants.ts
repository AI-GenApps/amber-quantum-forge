/** Mat, hop and balance numbers for game 66. Lean is in degrees; time is fixed steps of 1/60 s. */
export const STEPS_PER_SECOND = 60;
export const DT = 1 / STEPS_PER_SECOND;

/** The mat runs from x = 0 to x = 120; past either end is the drop. */
export const MAT_W = 120;
export const START_X = { p1: 40, p2: 80 } as const;

/** A hop lasts 0.55 s and covers 16 units toward the rival (never closer than a gap of 12). */
export const HOP_TICKS = 33;
export const HOP_DIST = 16;
export const MIN_GAP = 12;
/** The landing recovery, 0.3 s, during which taps are ignored. */
export const RECOVER_TICKS = 18;

/** A hopper that lands with a gap of this or less shoves the rival. */
export const SHOVE_GAP = 14;
export const SHOVE_LEAN = 35;
export const SHOVE_SLIDE = 6;
/** The shover leans back this much itself. */
export const RECOIL_LEAN = 5;
/** Two landings within 0.15 s clash. */
export const CLASH_TICKS = 9;
export const CLASH_LEAN = 15;
export const CLASH_SLIDE = 8;

/** Lean decays toward upright at this many degrees per second while grounded. */
export const DECAY = 20;
/** A lean beyond this is a fall on the back (or the front). */
export const FALL_LEAN = 80;
/** A wrestler leaning this much or more lands its hop on its head. */
export const HEAD_LEAN = 60;

/** Degrees per second of lean the wind adds, by strength. */
export const WIND_RATES = { none: 0, light: 4, strong: 9 } as const;
export const WIND_LEVELS = ["none", "light", "strong"] as const;

/** After 25 s the mat shrinks from both ends by 2 units per second. */
export const GUARD_TICKS = 25 * STEPS_PER_SECOND;
export const SHRINK_RATE = 2;
