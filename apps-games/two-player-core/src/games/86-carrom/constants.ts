import type { LevelTable } from "../../bot/types";
import type { MatchConfig } from "../../match/types";

/** The board in world units, y growing down. Seat 1 strikes from the bottom, seat 2 from the top. */
export const SIZE = 100;
export const CENTRE = SIZE / 2;

/** Cushions (restitution 0.7) and piece on piece (0.9). */
export const CUSHION_RESTITUTION = 0.7;
export const PIECE_RESTITUTION = 0.9;

export const POCKET_RADIUS = 5.5;
/** Pocket centres: the four corners. */
export const POCKETS = [
  { x: 0, y: 0 },
  { x: SIZE, y: 0 },
  { x: 0, y: SIZE },
  { x: SIZE, y: SIZE },
] as const;

export const PUCK_RADIUS = 2.8;
export const QUEEN_RADIUS = 2.8;
export const STRIKER_RADIUS = 3.6;
export const STRIKER_MASS = 3;
export const PUCK_MASS = 1;
/** Gap added between neighbours in the opening layout so nothing starts overlapping. */
export const LAYOUT_GAP = 0.05;

export const PUCKS_PER_SEAT = 9;
export const QUEEN_ID = 0;
/** The striker's id inside the roll simulation (pieces are 0 to 18). */
export const STRIKER_ID = 99;

/** The baseline: a segment 56 long, 16 units in from the seat's own side. */
export const BASE_LEFT = 22;
export const BASE_RIGHT = 78;
export const BASE_INSET = 16;
export const BASE_LENGTH = BASE_RIGHT - BASE_LEFT;

/** Pull length (units) that gives full power; a shorter pull than the minimum cancels the strike. */
export const PULL_MAX = 40;
export const PULL_MIN = 8;
/** Launch speed at full power, units per second. */
export const LAUNCH_SPEED = 210;
/** Deceleration in units per second squared; below the rest speed a piece stops. */
export const DECELERATION = 24;
export const REST_SPEED = 2;

/** Steps: up to 8 s to slide, up to 10 s to aim, up to 12 s of rolling, a 0.5 s result beat. */
export const SLIDE_TICKS = 480;
export const AIM_TICKS = 600;
export const ROLL_TICKS = 720;
export const BEAT_TICKS = 30;
/** After this many strikes each with no winner, the seat with more pucks down wins. */
export const STRIKE_CAP = 30;

/** One scoring match: the first seat to clear its pucks and cover the queen wins the round. */
export const MATCH: Partial<MatchConfig> = { pointsToWin: 1, maxRounds: 1 };

/** Bot error per level: direction in degrees, power as a fraction of the pull range. */
export const BOT_ERROR: LevelTable<{ readonly angleDeg: number; readonly power: number }> = {
  1: { angleDeg: 6, power: 0.15 },
  2: { angleDeg: 3, power: 0.07 },
  3: { angleDeg: 1, power: 0.03 },
};
/** Candidate strikes a bot considers per level. */
export const BOT_CANDIDATES: LevelTable<number> = { 1: 10, 2: 40, 3: 100 };
/** Steps a bot waits before it strikes: 1.2 s, 0.8 s, 0.5 s. */
export const BOT_THINK_TICKS: LevelTable<number> = { 1: 72, 2: 48, 3: 30 };
