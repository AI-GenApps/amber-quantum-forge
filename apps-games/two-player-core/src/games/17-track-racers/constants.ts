/** Track Racers numbers. Lengths are in track units, speeds in units a second, times in fixed steps (60 a second). */
export const STEPS_PER_SECOND = 60;
export const TRACK_LENGTH = 1400;
export const LAPS = 3;
export const RACE_LENGTH = TRACK_LENGTH * LAPS;

/** Bends along one lap, as `[start, end)` on the centre line. */
export const BENDS = [
  { start: 400, end: 700 },
  { start: 1100, end: 1400 },
] as const;

export const ACCELERATION = 150;
export const BRAKING = 200;
export const TOP_SPEED = 300;
/** Above this speed a car heats up inside a bend. */
export const SAFE_SPEED = 170;
/** The flame warning shows this far before a bend. */
export const WARNING_DISTANCE = 120;
/** Seconds of full heat gain inside a bend above the safe speed. */
export const HEAT_FILL_SECONDS = 0.7;
export const DRAIN_FACTOR = 2;
/** Steps a spun-out car sits still (1.0 s). */
export const SPIN_TICKS = 60;
/** A stalled race ends after 60 s of play. */
export const GUARD_TICKS = 60 * STEPS_PER_SECOND;
/** Lane offsets for drawing; the lanes never touch, so cars never block each other. */
export const LANE_OFFSET = { p1: 12, p2: -12 } as const;
