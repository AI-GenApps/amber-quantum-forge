import type { LevelTable } from "../../bot/types";
import type { MatchConfig } from "../../match/types";

/**
 * The field: 160 units long (x) and 80 high (y, up from the ground). Seat 1's own end is x = 0,
 * seat 2's x = 160. Speeds are units per second, durations are 60 Hz steps.
 */
export const FIELD_W = 160;
export const FIELD_H = 80;
/** A ball must cross an end line at this height or higher to score; below it the low wall turns it back. */
export const WALL_H = 18;

export const BALL_R = 4;
export const BALL_GRAVITY = 60;
export const BALL_BOUNCE = 0.7;
/** Rolling deceleration on the ground, units per second squared. */
export const ROLL_DECEL = 8;
export const BALL_START = { x: 80, y: 35 } as const;
/** The seeded sideways nudge the dropped ball gets, units per second. */
export const NUDGE = { low: 1, high: 4 } as const;

export const START_X = { p1: 50, p2: 110 } as const;
/** An avatar's centre stays this far inside the end lines. */
export const EDGE = 6;

/**
 * A hop is 33 steps (0.55 s) with a take-off speed of 50 units/s up. For a take-off that lands
 * after 0.55 s the avatar's gravity is 180 (2 x 50 / 0.55), not the ball's 60.
 */
export const HOP_VY = 50;
export const HOP_VX = 38;
export const HOP_TICKS = 33;
export const AVATAR_GRAVITY = (2 * HOP_VY) / (HOP_TICKS / 60);
export const RECOVER_TICKS = 12;
/** The leg swings through 110 degrees over the first 0.35 s of a hop. */
export const SWING_TICKS = 21;
export const SWING_DEG = 110;

export const BODY_H = 20;
export const HEAD_R = 5;
export const LEG_LEN = 12;
export const HIP_H = 12;
export const SHOULDER_R = 6;
/** Contact thickness of the leg segment. */
export const LEG_R = 2.5;

/** Ball speeds a part gives: the swinging leg, knee and body, the head (up and forward). */
export const KICK_SPEED = 120;
export const PUSH_SPEED = 45;
export const HEAD_SPEED = 55;
/** The head's pop leans forward by this share of its speed. */
export const HEAD_LEAN = 0.34;
/** A part can hit the ball again only after 0.2 s. */
export const PART_COOLDOWN = 12;

/** A round with no goal after 40 s is a drawn round. */
export const ROUND_TICKS = 2400;

/** First to 3 goals, a goal is a round, at most 5 rounds; the 1.2 s goal pause is the round result. */
export const MATCH: Partial<MatchConfig> = { pointsToWin: 3, maxRounds: 5, roundEndTicks: 72 };

export interface RagTuning {
  /** Steps the bot reads the ball late. */
  readonly lag: number;
  /** Heuristic noise and chance of a random tap per step. */
  readonly noise: number;
  readonly random: number;
  /** Chance a chosen hop goes the wrong way (level 1 only). */
  readonly wrongWay: number;
  /** How far ahead (steps) the bot looks for a meeting. */
  readonly horizon: number;
  /** Scores goals and own goals; false means "just hit it forward". */
  readonly readsGoals: boolean;
}

/** Easy reads 0.3 s late, medium 0.18 s, hard 0.08 s. */
export const RAG_TUNING: LevelTable<RagTuning> = {
  1: { lag: 18, noise: 0.5, random: 0.004, wrongWay: 0.25, horizon: 30, readsGoals: false },
  2: { lag: 11, noise: 0.25, random: 0.0008, wrongWay: 0, horizon: 36, readsGoals: true },
  3: { lag: 5, noise: 0.06, random: 0, wrongWay: 0, horizon: 42, readsGoals: true },
};
