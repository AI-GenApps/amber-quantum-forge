import type { Rng } from "@web-games/kit";
import { createHeuristicBot, type HeuristicLevel } from "../../bot/heuristic";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { distance, reach, shouldDash, targetFor } from "./tactics";
import type { BallAction, BallView, DashAction, ReleaseAction, SteerAction, Vec } from "./types";

/** Steps between decisions: about 0.4 s, 0.2 s and 0.13 s (the adapter floor is 8 steps). */
export const REACTION_TICKS: LevelTable<number> = { 1: 24, 2: 12, 3: 8 };

/** Steering noise (12%, 5%, 3% of the score spread) and the odd random move. */
export const NOISE: LevelTable<HeuristicLevel> = {
  1: { noise: 0.12, random: 0.03 },
  2: { noise: 0.05, random: 0 },
  3: { noise: 0.03, random: 0 },
};

/** Compass headings tried. */
export const HEADINGS = 16;
/** Steps a heading is projected forward to score it. */
const LOOK_TICKS = 14;

const RELEASE: ReleaseAction = { type: "release" };
export const DASH: DashAction = { type: "dash" };

/** The stick action that heads along `v`, a vector in the seat's own frame (y down on screen). */
export const steerAlong = (v: Vec): SteerAction => ({ type: "steer", x: v.x, y: 0 - v.y });

/** The heading an action asks for, in the seat's frame with y down. */
export const headingOf = (action: BallAction): Vec =>
  action.type === "steer" ? { x: action.x, y: 0 - action.y } : { x: 0, y: 0 };

export const candidates = (): BallAction[] => [
  ...Array.from({ length: HEADINGS }, (_, i) => {
    const angle = (i / HEADINGS) * 2 * Math.PI;
    return steerAlong({ x: Math.cos(angle), y: Math.sin(angle) });
  }),
  RELEASE,
];

/**
 * Bot class M: a heuristic scorer. It scores 16 headings by how much closer they bring the swimmer
 * to where it wants to be (see `tactics.ts`), taps the dash when the ball is in reach and the
 * swimmer is heading at it, and sends all of it through the ordinary actions once per reaction time.
 */
export const createBeachBot = (): Bot<BallView, BallAction | null> => {
  let level: BotLevel = 2;
  let nextAt: number | null = null;
  let lastTick = 0;
  let goal: Vec = { x: 50, y: 130 };
  const scorer = createHeuristicBot<BallView, BallAction>(
    {
      candidates: () => candidates(),
      score: (view, action) =>
        distance(view.me, goal) - distance(reach(view.me, headingOf(action), LOOK_TICKS), goal),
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
      if (nextAt === null || view.tick >= nextAt + REACTION_TICKS[level]) {
        nextAt = view.tick + REACTION_TICKS[level];
      }
      if (view.tick < nextAt) return null;
      nextAt = view.tick + REACTION_TICKS[level];
      if (shouldDash(view, level)) return DASH;
      goal = targetFor(view, level);
      return scorer.pick(view, rng, level);
    },
  };
};
