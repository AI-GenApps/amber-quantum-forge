import type { LevelTable } from "../../bot/types";
import type { MatchConfig } from "../../match/types";

/** The rink in world units, y growing down. Seat 1 sits at the bottom, seat 2 at the top. */
export const WIDTH = 100;
export const HEIGHT = 170;
export const MID = HEIGHT / 2;

/** Two bars along the midline leave a gap between these x values. */
export const GAP_LEFT = 37;
export const GAP_RIGHT = 63;
export const BAR_THICK = 5;

export const PUCKS_PER_SEAT = 4;
export const PUCK_RADIUS = 6;
export const WALL_RESTITUTION = 0.8;
/**
 * The kit bounces two bodies by the larger of their restitutions, so pucks use the wall value
 * (0.8): puck on puck and puck on wall bounce alike.
 */
export const PUCK_RESTITUTION = 0.8;

/** Starting scatter: at least this far from the midline and from each other, in the seat's frame. */
export const MIN_FROM_MID = 14;
export const MIN_APART = 14;

/** Pull length (rink units) that gives full power, and the shortest pull that counts. */
export const PULL_MAX = 50;
export const PULL_MIN = 8;
/** Launch speed at full power, units per second. */
export const LAUNCH_SPEED = 220;
/** Linear damping: about 0.6 of the speed is lost per second. */
export const PUCK_DAMPING = 0.6;
/** A puck slower than this is at rest. */
export const REST_SPEED = 3;
/** A puck whose centre is within this of the midline counts as on its owner's side. */
export const MID_MARGIN = 1.5;

/** Steps: up to 8 s to flick, up to 6 s of sliding, a 0.4 s result beat. */
export const AIM_TICKS = 480;
export const SLIDE_TICKS = 360;
export const BEAT_TICKS = 24;
/** After this many flicks each with no winner, the seat with more of its pucks across wins. */
export const FLICK_CAP = 10;

/** One scoring match: the first to bring all of its pucks across wins the round, and the round is the match. */
export const MATCH: Partial<MatchConfig> = { pointsToWin: 1, maxRounds: 1 };

/** Bot error per level: direction in degrees, power as a fraction of the pull range. */
export const SLING_ERROR: LevelTable<{ readonly angleDeg: number; readonly power: number }> = {
  1: { angleDeg: 8, power: 0.15 },
  2: { angleDeg: 4, power: 0.07 },
  3: { angleDeg: 1.5, power: 0.03 },
};
/** Candidate flicks a bot considers per level. */
export const SLING_CANDIDATES: LevelTable<number> = { 1: 12, 2: 40, 3: 120 };
/** Steps a bot waits before it flicks: 1.2 s, 0.8 s, 0.5 s. */
export const SLING_THINK_TICKS: LevelTable<number> = { 1: 72, 2: 48, 3: 30 };
