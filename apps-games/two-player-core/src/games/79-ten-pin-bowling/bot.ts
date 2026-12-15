import type { Rng } from "@web-games/kit";
import { createHeuristicBot, type HeuristicLevel } from "../../bot/heuristic";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { actionOf, rankShots, type ScoredShot, type Shot } from "./plan";
import type { BowlAction, BowlView, RollAction } from "./types";

/** How one level rolls. */
export interface BowlLevel {
  /** The bot does not roll before this many steps into the aim. */
  readonly think: number;
  /** How far its heading misses the shot it chose (degrees, on average). */
  readonly headingError: number;
  /** How far its start misses the shot it chose (lane units, on average). */
  readonly startError: number;
}

export const BOWL_LEVELS: LevelTable<BowlLevel> = {
  // easy: thinks 1.2 s, wobbly heading and start, no hook
  1: { think: 72, headingError: 3, startError: 1.5 },
  // medium: thinks 0.8 s
  2: { think: 48, headingError: 1.5, startError: 0.7 },
  // hard: thinks 0.5 s, nearly the shot it planned
  3: { think: 30, headingError: 0.6, startError: 0.3 },
};

/** The shots a bot chooses among are the best ten; easy picks one of them blindly a quarter of the time. */
export const BOWL_TOP = 10;
/** Among equal shots a bot prefers one that starts nearer the middle: a miss costs it less there. */
export const EDGE_PENALTY = 0.04;
export const BOWL_BLUR: LevelTable<HeuristicLevel> = {
  1: { noise: 0.05, random: 0.25 },
  2: { noise: 0.05, random: 0 },
  3: { noise: 0.02, random: 0 },
};

/** A bell-shaped number whose size averages `size` and never passes three times it. */
const miss = (rng: Rng, size: number): number =>
  ((rng.next() + rng.next() + rng.next()) / 1.5 - 1) * 3 * size;

/** The shot a level goes for on this rack: the best of its shots, chosen by the heuristic scorer. */
export const chooseShot = (view: BowlView, level: BotLevel, rng: Rng): ScoredShot => {
  const standing = view.standing[view.you];
  const best = rankShots(standing, level, rng).slice(0, BOWL_TOP);
  const chooser = createHeuristicBot<BowlView, ScoredShot>(
    {
      candidates: () => best,
      score: (_view, shot) => shot.score - EDGE_PENALTY * Math.abs(shot.x),
    },
    BOWL_BLUR,
  );
  return chooser.pick(view, rng, level);
};

/** The roll action for a shot after the level's own errors in heading and start. */
export const rollFor = (shot: Shot, level: BotLevel, rng: Rng): RollAction => {
  const setting = BOWL_LEVELS[level];
  return actionOf({
    ...shot,
    x: shot.x + miss(rng, setting.startError),
    headingDeg: shot.headingDeg + miss(rng, setting.headingError),
  });
};

/**
 * Bot class M. After its thinking time it picks the shot that knocks down the most of the pins
 * standing on its lane (found by rolling shots on a copy of the lane, with the same physics) and
 * rolls it with the level's errors. It reads only the view: its own lane's standing pins. Make
 * one per seat.
 */
export const createBowlingBot = (): Bot<BowlView, BowlAction | null> => {
  let planned: { readonly seq: number; readonly action: RollAction } | null = null;
  return {
    reset() {
      planned = null;
    },
    pick(view, rng, level) {
      if (view.winner !== null || !view.yourTurn) return null;
      if (view.aimAge < BOWL_LEVELS[level].think) return null;
      if (planned?.seq !== view.rollSeq) {
        planned = { seq: view.rollSeq, action: rollFor(chooseShot(view, level, rng), level, rng) };
      }
      return planned.action;
    },
  };
};

export const bowlingBot = createBowlingBot();
