import {
  CLASH_TICKS,
  FALL_LEAN,
  HOP_DIST,
  HOP_TICKS,
  MAT_W,
  MIN_GAP,
  SHOVE_GAP,
  SHOVE_LEAN,
} from "./constants";
import type { FlipView } from "./types";

export interface FlipBotLevel {
  /** Steps the bot reads the rival late (0.3 s, 0.18 s, 0.08 s). */
  readonly delay: number;
  /** The most steps it mistimes a hop by. */
  readonly error: number;
  /** Whether it reasons about landing order at all (level 1 hops whenever it is free). */
  readonly timing: boolean;
  /** It will not hop at a lean beyond this (infinite: never checks). */
  readonly leanLimit: number;
  /** How much a clash is worth avoiding. */
  readonly clashPenalty: number;
  /** Whether it likes shoves that push the rival toward the end of the mat. */
  readonly pushes: boolean;
}

export const FLIP_BOT_LEVELS: Readonly<Record<1 | 2 | 3, FlipBotLevel>> = {
  1: {
    delay: 18,
    error: 7,
    timing: false,
    leanLimit: Number.POSITIVE_INFINITY,
    clashPenalty: 0,
    pushes: false,
  },
  2: { delay: 11, error: 4, timing: true, leanLimit: 40, clashPenalty: 8, pushes: false },
  3: { delay: 5, error: 2, timing: true, leanLimit: 40, clashPenalty: 40, pushes: true },
};

/** Steps a free rival is assumed to need before it hops. */
export const RIVAL_REACT = 10;

/** Steps until the rival could land, if it started its next hop as soon as it may. */
export const rivalLanding = (view: FlipView): number => {
  const { rival } = view;
  if (rival.hop > 0) return rival.hop;
  if (rival.recover > 0) return rival.recover + HOP_TICKS;
  return RIVAL_REACT + HOP_TICKS;
};

/** The gap after both hops that are under way (mine, now, and the rival's) have run their course. */
export const gapAfter = (view: FlipView): number => {
  const gap = view.rival.x - view.me.x;
  const rivalMove = view.rival.hop > 0 ? HOP_DIST * (view.rival.hop / HOP_TICKS) : 0;
  return Math.max(MIN_GAP, gap - HOP_DIST - rivalMove);
};

/** What a hop now is worth: a shove that lands first, against a clash or being shoved first. */
export const hopValue = (view: FlipView, level: FlipBotLevel): number => {
  if (!level.timing) return 1;
  if (Math.abs(view.me.lean) >= level.leanLimit) return -100;
  const margin = rivalLanding(view) - HOP_TICKS;
  const contact = gapAfter(view) <= SHOVE_GAP;
  const wind = view.wind.dir * view.windRate * 0.1;
  if (!contact) return 4 + wind;
  if (Math.abs(margin) <= CLASH_TICKS) return 0 - level.clashPenalty + wind;
  if (margin > 0) {
    const kill = view.rival.lean + SHOVE_LEAN > FALL_LEAN ? 100 : 0;
    const edge = level.pushes ? (view.rival.x / MAT_W) * 10 : 0;
    return 35 + kill + edge + wind;
  }
  return -35 + wind;
};
