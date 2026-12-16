import type { Rng } from "@web-games/kit";
import { createHeuristicBot, type HeuristicLevel } from "../../bot/heuristic";
import type { Bot, LevelTable } from "../../bot/types";
import { FLIP_BOT_LEVELS, type FlipBotLevel, hopValue } from "./model";
import type { FlipAction, FlipView } from "./types";

export { FLIP_BOT_LEVELS, type FlipBotLevel } from "./model";

type Choice = "hop" | "wait";

/** Noise on the two scores is small: the model decides, the level only blurs a close call. */
const NOISE: LevelTable<HeuristicLevel> = {
  1: { noise: 0.05, random: 0 },
  2: { noise: 0.05, random: 0 },
  3: { noise: 0.02, random: 0 },
};

/**
 * Bot class M: a heuristic planner. It reads the rival `delay` steps late, scores a hop against
 * waiting by who would land first (a shove), a clash or being shoved, its own lean and the wind,
 * then taps `hop` a few steps off the ideal moment. It acts only through the same `hop` a thumb sends.
 */
export const createFlipBot = (): Bot<FlipView, FlipAction | null> => {
  let queue: FlipView[] = [];
  let fireAt: number | null = null;
  let settings: FlipBotLevel = FLIP_BOT_LEVELS[2];
  let lastTick = 0;
  const scorer = createHeuristicBot<FlipView, Choice>(
    {
      candidates: () => ["hop", "wait"],
      score: (view, choice) => (choice === "hop" ? hopValue(view, settings) : 0),
    },
    NOISE,
  );
  const reset = (): void => {
    queue = [];
    fireAt = null;
    lastTick = 0;
  };
  return {
    reset,
    pick(view, rng: Rng, level) {
      // time ran backwards: a new round began without a reset
      if (view.tick < lastTick) reset();
      lastTick = view.tick;
      settings = FLIP_BOT_LEVELS[level];
      queue.push(view);
      if (queue.length > settings.delay + 1) queue = queue.slice(queue.length - settings.delay - 1);
      if (view.result !== null || !view.me.free || queue.length <= settings.delay) return null;
      const seen = queue[0] as FlipView;
      // the rival as it was `delay` steps ago, myself as I am
      const choice = scorer.pick({ ...view, rival: seen.rival, wind: view.wind }, rng, level);
      if (choice === "wait") {
        fireAt = null;
        return null;
      }
      if (fireAt === null) fireAt = view.tick + rng.int(settings.error + 1);
      if (view.tick < fireAt) return null;
      fireAt = null;
      return { type: "hop" };
    },
  };
};
