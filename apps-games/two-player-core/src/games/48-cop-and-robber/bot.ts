import type { Rng } from "@web-games/kit";
import { createHeuristicBot, type HeuristicLevel } from "../../bot/heuristic";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { valueOfHeading } from "./lookahead";
import type { ChaseAction, ChaseView, ReleaseAction, SteerAction, Vec } from "./types";

/** Steps between decisions: 0.4 s, 0.2 s and about 0.13 s (the adapter floor is 8 steps). */
export const REACTION_TICKS: LevelTable<number> = { 1: 24, 2: 12, 3: 8 };

/** Steering noise (a share of the score spread) and the odd random move. */
export const NOISE: LevelTable<HeuristicLevel> = {
  1: { noise: 0.1, random: 0.03 },
  2: { noise: 0.05, random: 0 },
  3: { noise: 0.02, random: 0 },
};

/** Headings tried: 16 around the compass. */
export const HEADINGS = 16;

const RELEASE: ReleaseAction = { type: "release" };

/** The stick action that heads along `v`, a vector in the seat's own frame (y down on screen). */
export const steerAlong = (v: Vec): SteerAction => ({ type: "steer", x: v.x, y: 0 - v.y });

/** The heading an action asks for, in the seat's frame with y down. */
export const headingOf = (action: ChaseAction): Vec =>
  action.type === "steer" ? { x: action.x, y: 0 - action.y } : { x: 0, y: 0 };

export const candidates = (): ChaseAction[] => [
  ...Array.from({ length: HEADINGS }, (_, i) => {
    const angle = (i / HEADINGS) * 2 * Math.PI;
    return steerAlong({ x: Math.cos(angle), y: Math.sin(angle) });
  }),
  RELEASE,
];

/**
 * Bot class M: a heuristic scorer. It reads only its own view (everything in the room is public),
 * scores 16 headings by a short look-ahead and sends the best as an ordinary `steer`, once per
 * reaction time. The robber and the cop use different scorers (see `lookahead.ts`).
 */
export const createChaseBot = (): Bot<ChaseView, ChaseAction | null> => {
  let level: BotLevel = 2;
  let nextAt: number | null = null;
  let lastTick = 0;
  const scorer = createHeuristicBot<ChaseView, ChaseAction>(
    {
      candidates: () => candidates(),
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
      if (view.result !== null || view.phase !== "run") return null;
      if (nextAt === null || view.tick >= nextAt + REACTION_TICKS[level]) {
        nextAt = view.tick + REACTION_TICKS[level];
      }
      if (view.tick < nextAt) return null;
      nextAt = view.tick + REACTION_TICKS[level];
      return scorer.pick(view, rng, level);
    },
  };
};
