import type { Rng } from "@web-games/kit";
import { createHeuristicBot, type HeuristicLevel } from "../../bot/heuristic";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { valueOfHeading } from "./lookahead";
import type { CrownAction, CrownView, ReleaseAction, SteerAction, Vec } from "./types";

/** Steps between decisions: reaction about 0.35 s, 0.2 s and 0.1 s. */
export const REACTION_TICKS: LevelTable<number> = { 1: 21, 2: 12, 3: 6 };

/** Steering noise (15%, 7%, 2% of the spread of the scores) and the odd random move. */
export const NOISE: LevelTable<HeuristicLevel> = {
  1: { noise: 0.15, random: 0.03 },
  2: { noise: 0.07, random: 0 },
  3: { noise: 0.02, random: 0 },
};

/** Headings tried: 16 around the compass, 8 for the deep search. */
export const HEADINGS: LevelTable<number> = { 1: 16, 2: 16, 3: 8 };

/** The easy bot stands still this often while its crown is protected. */
export const IDLE_WHILE_IMMUNE = 0.2;

const RELEASE: ReleaseAction = { type: "release" };

/** The stick action that heads along `v`, a vector in the seat's own frame (y down on screen). */
export const steerAlong = (v: Vec): SteerAction => ({ type: "steer", x: v.x, y: 0 - v.y });

/** The heading an action asks for, in the seat's frame with y down. */
export const headingOf = (action: CrownAction): Vec =>
  action.type === "steer" ? { x: action.x, y: 0 - action.y } : { x: 0, y: 0 };

export const candidatesFor = (level: BotLevel): CrownAction[] => {
  const count = HEADINGS[level];
  const list: CrownAction[] = Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * 2 * Math.PI;
    return steerAlong({ x: Math.cos(angle), y: Math.sin(angle) });
  });
  return [...list, RELEASE];
};

/**
 * Bot class M: a heuristic scorer. It sees the whole yard (it is public), scores 16 headings by a
 * short look-ahead (see `lookahead.ts`) and sends the best as an ordinary `steer`. The level sets
 * how often it decides, how much noise blurs the scores and how much the look-ahead knows.
 */
export const createCrownBot = (): Bot<CrownView, CrownAction | null> => {
  let level: BotLevel = 2;
  let nextAt: number | null = null;
  let lastTick = 0;
  const scorer = createHeuristicBot<CrownView, CrownAction>(
    {
      candidates: () => candidatesFor(level),
      score: (view, action) => valueOfHeading(view, headingOf(action), level),
    },
    NOISE,
  );
  const reset = (): void => {
    nextAt = null;
    lastTick = 0;
  };
  return {
    reset,
    pick(view, rng: Rng, nextLevel) {
      // time ran backwards: a new round began without a reset
      if (view.tick < lastTick) reset();
      lastTick = view.tick;
      level = nextLevel;
      if (view.result !== null) return null;
      if (nextAt === null) nextAt = view.tick + REACTION_TICKS[level];
      if (view.tick < nextAt) return null;
      nextAt = view.tick + REACTION_TICKS[level];
      const wasteful = level === 1 && view.crown.holder === "you" && view.immune.you > 0;
      if (wasteful && rng.chance(IDLE_WHILE_IMMUNE)) return RELEASE;
      return scorer.pick(view, rng, level);
    },
  };
};
