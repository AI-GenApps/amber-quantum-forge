import type { LevelTable } from "../../bot/types";
import type { MatchConfig } from "../../match/types";

/** The track frame: 100 wide and 190 high, y growing down. Speeds are units per second. */
export const TRACK_W = 100;
export const TRACK_H = 190;
/** The stadium centreline: straights at x = 30 and x = 70 from y = 60 to y = 130, half circles of radius 20. */
export const LEFT_X = 30;
export const RIGHT_X = 70;
export const TOP_Y = 60;
export const BOTTOM_Y = 130;
export const MID_X = 50;
export const RADIUS = 20;
export const STRAIGHT = BOTTOM_Y - TOP_Y;
/** Lap length, about 266 units. */
export const LAP = 2 * STRAIGHT + 2 * Math.PI * RADIUS;
/** The track is 16 units wide, bounded by tyre barriers. */
export const HALF_WIDTH = 8;

/** The start line is on the left straight at y = 100; the arc length s is 0 there and grows up the screen. */
export const START_Y = 100;
/** Four gates in order: the start line, the top of the left straight, the right straight, the bottom curve. */
export const GATES = [0, 40, 138, 204] as const;

export const CAR_R = 3;
export const LANE = 4;
export const GRID_Y = 106;
export const GRID_JITTER = 1.5;

export const MAX_SPEED = 38;
export const ACCEL = 30;
export const BRAKE = 45;
/** The most a car turns, degrees per second, less at speed. */
export const TURN_DEG = 150;
export const TURN_SPEED_LOSS = 0.35;
/** A hard turn at speed loses this share of speed per 45 degrees of heading change. */
export const TURN_COST = 0.08;
/** A stick shorter than this is "let go". */
export const DEAD_ZONE = 0.15;

export const CAR_BOUNCE = 0.5;
export const BARRIER_BOUNCE = 0.3;
/** A barrier hit costs 20% of the speed. */
export const BARRIER_KEEP = 0.8;
/** A graze slower than this into a barrier just slides along it, with no bounce and no cost. */
export const SCRAPE = 2;

export const LAPS = 7;
/** A stalled race ends after 180 s. */
export const RACE_TICKS = 180 * 60;

/** One scoring match: the race is the match. */
export const MATCH: Partial<MatchConfig> = { pointsToWin: 1, maxRounds: 1 };

export interface CarTuning {
  /** The most throttle the bot uses. */
  readonly cap: number;
  /** Steps ahead along the racing line, in track units, plus a share of the speed. */
  readonly look: number;
  /** How hard it eases for the curve ahead (0 never, 1 fully). */
  readonly ease: number;
  /** The lowest throttle it eases to. */
  readonly floor: number;
  /** The lateral offset of its racing line in a curve: negative is toward the infield, positive wide. */
  readonly line: number;
  /** Bumps a car alongside. */
  readonly bumps: boolean;
  /** Takes the clear side of a car in front instead of running into it. */
  readonly passes: boolean;
  /** Heuristic noise on the steering choice. */
  readonly noise: number;
}

/** Easy: 70% throttle, short look, late braking; medium 88%; hard 100%, inside line, bumps. */
export const CAR_TUNING: LevelTable<CarTuning> = {
  1: { cap: 0.7, look: 7, ease: 0.1, floor: 0.6, line: 0, bumps: false, passes: false, noise: 0.1 },
  2: {
    cap: 0.88,
    look: 12,
    ease: 0.3,
    floor: 0.6,
    line: 0.5,
    bumps: false,
    passes: true,
    noise: 0.05,
  },
  3: { cap: 1, look: 14, ease: 0.35, floor: 0.7, line: -2, bumps: true, passes: true, noise: 0.02 },
};
