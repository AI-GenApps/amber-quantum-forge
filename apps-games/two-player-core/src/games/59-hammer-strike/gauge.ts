/** Needle maths for the strength gauge. Angles are degrees from straight up, -60 to +60. */
export const MAX_ANGLE = 60;
/** Length of one pass of the needle from one end to the other. */
export const SWEEP = MAX_ANGLE * 2;
/** Length of the full there-and-back pendulum path. */
export const PERIOD = SWEEP * 2;
/** Steps per second of the fixed loop. */
export const TICKS_PER_SECOND = 60;
/** Regular swings per match; further swings are sudden death. */
export const SWINGS = 3;
/** A stop within this many degrees of straight up is a full 100 and rings the bell. */
export const BELL_ANGLE = 1.5;
/** A needle that has not been stopped after 4 s fires by itself. */
export const AUTO_FIRE_TICKS = 4 * TICKS_PER_SECOND;
/** The result beat after both seats struck: 1.2 s. */
export const RESULT_TICKS = 72;

/** Needle speeds in degrees per second for swings 1 to 3; sudden death uses the last one. */
export const SWING_SPEEDS = [90, 120, 150] as const;

const SUDDEN_DEATH_SPEED = 150;

export const speedFor = (swing: number): number => SWING_SPEEDS[swing - 1] ?? SUDDEN_DEATH_SPEED;

/** Needle angle for a distance travelled along the pendulum path (it wraps every `PERIOD`). */
export const angleAt = (pos: number): number => {
  const p = ((pos % PERIOD) + PERIOD) % PERIOD;
  return p <= SWEEP ? p - MAX_ANGLE : PERIOD - p - MAX_ANGLE;
};

/** Hit score 0 to 100: 100 at dead centre, falling in a straight line to 0 at the ends. */
export const hitScore = (angle: number): number => {
  const off = Math.abs(angle);
  if (off <= BELL_ANGLE) return 100;
  return Math.max(0, Math.round(100 * (1 - off / MAX_ANGLE)));
};

export const isBell = (hit: number | null): boolean => hit === 100;
