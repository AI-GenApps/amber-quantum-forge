import type { PerSeat } from "../../match/seats";

/** The floor is 4 by 4 tiles; the world frame has seat 1 at the bottom (row 3) and seat 2 at the top (row 0). */
export const SIZE = 4;
export const STONES = 3;
export const STARTS: PerSeat<{ readonly col: number; readonly row: number }> = {
  p1: { col: 1, row: 3 },
  p2: { col: 2, row: 0 },
};

/** A hop takes 0.18 s. */
export const HOP_STEPS = 11;

/** First telegraph at 1.5 s; a wave then starts every 1.6 s, every 1.3 s after 20 s. */
export const FIRST_WAVE_AT = 90;
export const WAVE_EVERY = 96;
export const LATE_WAVE_EVERY = 78;
export const LATE_AT = 1200;
/** The warning lasts 1.0 s, 0.7 s after 20 s. */
export const TELEGRAPH = 60;
export const LATE_TELEGRAPH = 42;
/** The spikes thrust across the line in 0.15 s, hold for 0.25 s and retract. */
export const THRUST_STEPS = 9;
export const HOLD_STEPS = 15;

export const FAIR_ATTEMPTS = 5;
/** A round where both seats are still standing after 60 s is a drawn replay. */
export const GUARD_STEPS = 3600;
