import type { LevelTable } from "../../bot/types";
import type { MatchConfig } from "../../match/types";

/** The field in the thrower's own frame: x grows right, y grows down, the thrower sits at the bottom. */
export const FIELD_W = 100;
export const FIELD_H = 160;

export const CANE_COUNT = 7;
export const CANE_W = 10;
export const CANE_GAP = 4;
/** Left edge of the first cane: 7 canes and 6 gaps make 94 units, centred on the 100 unit field. */
export const CANE_X0 = 3;
export const CANE_PITCH = CANE_W + CANE_GAP;
/** Row lines: a seat's own canes stand at the bottom edge, the rival's at the top edge. */
export const OWN_ROW_Y = 156;
export const RIVAL_ROW_Y = 4;

/** The star's rest circle, and the distance it travels to the rival's row line. */
export const STAR_START = { x: 50, y: 110 } as const;
export const STAR_RADIUS = 6;
export const TRIP = STAR_START.y - RIVAL_ROW_Y;

/** Steps (60 per second): up to 8 s to swipe, a 0.9 s flight, a 0.6 s return beat. */
export const AIM_TICKS = 480;
export const FLIGHT_TICKS = 54;
export const RETURN_TICKS = 36;

/** The heading is clamped to this many degrees either side of straight up. */
export const HEADING_MAX_DEG = 35;
/** Sideways bend at the end of the trip for a spin of 1, in units. */
export const SPIN_SHIFT = 22;
/** A swipe shorter than this (units) or slower than this (units per second) is cancelled. */
export const MIN_SWIPE = 30;
export const MIN_SWIPE_SPEED = 300;
/** A throw cuts at most this many canes (the two nearest to the star's centre). */
export const MAX_CUT = 2;

/** After this many throws each with no winner, the seat with more canes left wins. */
export const THROW_CAP = 14;
/** A tie on the last pair of throws is replayed this many times at most. */
export const MAX_REPLAYS = 3;

/** One scoring match: the first seat to cut every cane wins the round, and the round is the match. */
export const MATCH: Partial<MatchConfig> = { pointsToWin: 1, maxRounds: 1 };

/** Bot error per level: heading in degrees, spin as a fraction of the full spin range. */
export const BAMBOO_ERROR: LevelTable<{ readonly headingDeg: number; readonly spin: number }> = {
  1: { headingDeg: 5, spin: 0.35 },
  2: { headingDeg: 2.5, spin: 0.18 },
  3: { headingDeg: 1, spin: 0.07 },
};
/** Steps a bot waits before it swipes: 1.2 s, 0.8 s, 0.5 s. */
export const BAMBOO_THINK_TICKS: LevelTable<number> = { 1: 72, 2: 48, 3: 30 };
