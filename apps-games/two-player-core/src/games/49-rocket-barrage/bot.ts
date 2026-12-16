import type { Rng } from "@web-games/kit";
import { createHeuristicBot, type HeuristicLevel } from "../../bot/heuristic";
import { type ReactionLevel, sampleReactionTicks } from "../../bot/reactor";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { cancelsThreat, myShot, takesCoin, wheelMiss } from "./predict";
import type { BarrageView, FireAction } from "./types";

export interface RocketLevel {
  /** The bot thinks the rival wheel is this many steps behind where it is. */
  readonly lagTicks: number;
  /** It fires when the predicted shot passes the wheel centre within this angle of a perfect line. */
  readonly acceptDeg: number;
  readonly coin: boolean;
  readonly cancel: boolean;
  /** Reaction delay in steps: about 0.35 s, 0.2 s and 0.1 s. */
  readonly reaction: ReactionLevel;
}

export const ROCKET_LEVELS: LevelTable<RocketLevel> = {
  1: {
    lagTicks: 21,
    acceptDeg: 8,
    coin: false,
    cancel: false,
    reaction: { meanTicks: 21, spreadTicks: 6, lapse: 0.1 },
  },
  2: {
    lagTicks: 9,
    acceptDeg: 4,
    coin: true,
    cancel: false,
    reaction: { meanTicks: 12, spreadTicks: 4, lapse: 0.03 },
  },
  3: {
    lagTicks: 0,
    acceptDeg: 1.5,
    coin: true,
    cancel: true,
    reaction: { meanTicks: 8, spreadTicks: 2, lapse: 0 },
  },
};

/** A small chance to second-guess a shot the bot has lined up. */
export const ROCKET_DECISION: LevelTable<HeuristicLevel> = {
  1: { noise: 0.2, random: 0.1 },
  2: { noise: 0.05, random: 0.03 },
  3: { noise: 0, random: 0 },
};

/**
 * How good a shot fired at `fireTick` looks: positive means fire. A wheel shot is judged by its
 * predicted closest approach against the accepted angle over the distance to the rival; a coin
 * shot or (hard) a cancel of an incoming rocket counts as a small positive.
 */
export const shotValue = (view: BarrageView, fireTick: number, level: BotLevel): number => {
  const setting = ROCKET_LEVELS[level];
  const path = myShot(view, fireTick);
  const reach = Math.abs(view.me.y - view.rival.y);
  const wheel =
    Math.tan((setting.acceptDeg * Math.PI) / 180) * reach -
    wheelMiss(view, path, fireTick, setting.lagTicks);
  const coin = setting.coin && takesCoin(view, path) ? 1 : Number.NEGATIVE_INFINITY;
  const cancel =
    setting.cancel && cancelsThreat(view, path, fireTick) ? 1 : Number.NEGATIVE_INFINITY;
  return Math.max(wheel, coin, cancel);
};

const FIRE: FireAction = { type: "fire" };

/**
 * Bot class M. Every step it asks whether a shot fired a reaction time from now would be lined up
 * (its own heading and wheel are known sines; the rival's wheel as well as its level can read it).
 * If so it commits, waits that reaction time, and a heuristic scorer makes the final call before it
 * presses. It obeys the reload and reads only the view. Make one per seat.
 */
export const createRocketBot = (): Bot<BarrageView, FireAction | null> => {
  let pendingAt: number | null = null;
  let level: BotLevel = 2;
  const decider = createHeuristicBot<BarrageView, FireAction | null>(
    {
      candidates: (view) => (view.me.readyIn === 0 ? [null, FIRE] : [null]),
      score: (view, action) => (action === null ? 0 : shotValue(view, view.tick, level)),
    },
    ROCKET_DECISION,
  );
  return {
    reset() {
      pendingAt = null;
    },
    pick(view: BarrageView, rng: Rng, botLevel: BotLevel) {
      level = botLevel;
      if (view.winner !== null) return null;
      if (pendingAt !== null) {
        if (view.tick < pendingAt) return null;
        pendingAt = null;
        return decider.pick(view, rng, botLevel);
      }
      const delay = sampleReactionTicks(ROCKET_LEVELS[botLevel].reaction, rng);
      if (view.me.readyIn <= delay && shotValue(view, view.tick + delay, botLevel) > 0) {
        pendingAt = view.tick + delay;
      }
      return null;
    },
  };
};

export const rocketBot = createRocketBot();
