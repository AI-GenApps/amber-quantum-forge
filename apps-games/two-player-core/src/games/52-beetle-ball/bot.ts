import type { Rng } from "@web-games/kit";
import { createHeuristicBot, type HeuristicLevel } from "../../bot/heuristic";
import type { Bot, LevelTable } from "../../bot/types";
import { TUNING, type Tuning, targetFor, valueOfHeading } from "./plan";
import type { BeetleAction, BeetleView, ReleaseAction, SteerAction, Vec } from "./types";

export { TUNING } from "./plan";

/** Steering noise (12%, 6% and 3% of the spread of the scores) and the odd random heading. */
export const NOISE: LevelTable<HeuristicLevel> = {
  1: { noise: 0.12, random: 0.03 },
  2: { noise: 0.06, random: 0 },
  3: { noise: 0.03, random: 0 },
};

/** Headings tried: 16 round the compass. */
export const HEADINGS = 16;

const RELEASE: ReleaseAction = { type: "release" };

/** The stick action that heads along `v`, a vector in the seat's frame (y down on screen). */
export const steerAlong = (v: Vec): SteerAction => ({ type: "steer", x: v.x, y: 0 - v.y });

/** The heading an action asks for, in the seat's frame with y down. */
export const headingOf = (action: BeetleAction): Vec =>
  action.type === "steer" ? { x: action.x, y: 0 - action.y } : { x: 0, y: 0 };

export const candidates = (): BeetleAction[] => {
  const list: BeetleAction[] = Array.from({ length: HEADINGS }, (_, i) => {
    const angle = (i / HEADINGS) * 2 * Math.PI;
    return steerAlong({ x: Math.cos(angle), y: Math.sin(angle) });
  });
  return [...list, RELEASE];
};

/**
 * Bot class M: a heuristic scorer. Every few steps (its reaction time) it picks a target (see
 * `plan.ts`), scores 16 stick headings and a stop, and sends the best as an ordinary `steer` or
 * `release`; between decisions the stick stays where it is. The level sets how late it reacts,
 * how far it looks, how it treats mites and whether it blocks, banks and baits.
 */
export const createBeetleBot = (): Bot<BeetleView, BeetleAction | null> => {
  let tuning: Tuning = TUNING[2];
  let target: Vec = { x: 50, y: 80 };
  let nextAt: number | null = null;
  let lastTick = 0;
  const scorer = createHeuristicBot<BeetleView, BeetleAction>(
    {
      candidates,
      score: (view, action) => valueOfHeading(view, headingOf(action), target, tuning),
    },
    NOISE,
  );
  const reset = (): void => {
    nextAt = null;
    lastTick = 0;
  };
  return {
    reset,
    pick(view, rng: Rng, level) {
      // time ran backwards: a new round began without a reset
      if (view.tick < lastTick) reset();
      lastTick = view.tick;
      if (view.result !== null) return null;
      tuning = TUNING[level];
      if (nextAt === null) nextAt = view.tick + tuning.interval;
      if (view.tick < nextAt) return null;
      nextAt = view.tick + tuning.interval;
      if (view.me.stun > 0) return null;
      target = targetFor(view, tuning);
      return scorer.pick(view, rng, level);
    },
  };
};
