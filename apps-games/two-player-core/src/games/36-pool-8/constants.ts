import type { LevelTable } from "../../bot/types";
import type { MatchConfig } from "../../match/types";

/** The table in world units, y growing down. Seat 1 sits at the bottom, seat 2 at the top. */
export const TABLE_W = 100;
export const TABLE_H = 190;
export const BALL_R = 3.2;

/**
 * Cushions give back 75% of the normal speed, balls 95%. The physics kit bounces two bodies by the
 * larger of their restitutions, so every ball carries `BALL_RESTITUTION` and a cushion hit is then
 * softened by `CUSHION_SOFTEN` (0.75 / 0.95) afterwards.
 */
export const BALL_RESTITUTION = 0.95;
export const CUSHION_RESTITUTION = 0.75;
export const CUSHION_SOFTEN = CUSHION_RESTITUTION / BALL_RESTITUTION;
/** Rolling deceleration in units per second squared; below `REST_SPEED` a ball is at rest. */
export const DECEL = 16;
export const REST_SPEED = 2;

export interface Pocket {
  readonly x: number;
  readonly y: number;
  readonly r: number;
}
const CORNER = 6.5;
const SIDE = 6;
/** Four corners and the middle of each long side. A ball is potted when its centre is inside. */
export const POCKETS: readonly Pocket[] = [
  { x: 0, y: 0, r: CORNER },
  { x: TABLE_W, y: 0, r: CORNER },
  { x: 0, y: TABLE_H / 2, r: SIDE },
  { x: TABLE_W, y: TABLE_H / 2, r: SIDE },
  { x: 0, y: TABLE_H, r: CORNER },
  { x: TABLE_W, y: TABLE_H, r: CORNER },
];

/** Ids: 0 the cue ball, 1 to 7 seat 1's coral balls, 8 to 14 seat 2's blue balls, 15 the black. */
export const CUE_ID = 0;
export const BLACK_ID = 15;
export const GROUP_SIZE = 7;
export const BALL_COUNT = 16;

/** The rack's apex (toward the top) and the gap between neighbouring centres. */
export const RACK_APEX = { x: 50, y: 60 } as const;
export const RACK_GAP = 6.6;
export const HEAD_SPOT = { x: 50, y: 140 } as const;

/** A pull of this length (table units) is full power; under `PULL_MIN` the shot is cancelled. */
export const PULL_MAX = 40;
export const PULL_MIN = 8;
/** Launch speed at full power, units per second. */
export const MAX_SPEED = 200;

/** Steps: 12 s to place, 20 s to aim, up to 15 s of rolling, a 0.5 s result beat. */
export const PLACE_TICKS = 720;
export const AIM_TICKS = 1200;
export const ROLL_TICKS = 900;
export const BEAT_TICKS = 30;
/** After this many shots each with no winner, the seat with fewer balls left wins. */
export const SHOT_CAP = 40;

/** One scoring match: the black ball (or the shot cap) decides it. */
export const MATCH: Partial<MatchConfig> = { pointsToWin: 1, maxRounds: 1 };

/** Bot error per level: direction in degrees and power as a fraction of full power. */
export const POOL_ERROR: LevelTable<{ readonly angleDeg: number; readonly power: number }> = {
  1: { angleDeg: 6, power: 0.15 },
  2: { angleDeg: 3, power: 0.07 },
  3: { angleDeg: 1, power: 0.03 },
};
/** Candidate shots considered per level, and how many of the best are played out on a copy. */
export const POOL_CANDIDATES: LevelTable<number> = { 1: 10, 2: 40, 3: 120 };
export const POOL_SIMULATED: LevelTable<number> = { 1: 10, 2: 14, 3: 22 };
/** Steps a bot waits before it shoots: 1.2 s, 0.8 s, 0.5 s. */
export const POOL_THINK_TICKS: LevelTable<number> = { 1: 72, 2: 48, 3: 30 };
