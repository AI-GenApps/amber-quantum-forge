import type { Rng } from "@web-games/kit";
import type { Bot, BotLevel, LevelTable } from "./types";

export interface ReactionLevel {
  /** Average time to react, in fixed steps (60 per second). */
  meanTicks: number;
  /** The reaction is spread over mean plus or minus this many steps. */
  spreadTicks: number;
  /** Probability of a lapse: the bot loses focus and reacts two reaction times later. */
  lapse: number;
}

export const DEFAULT_REACTION_LEVELS: LevelTable<ReactionLevel> = {
  1: { meanTicks: 66, spreadTicks: 24, lapse: 0.2 },
  2: { meanTicks: 36, spreadTicks: 14, lapse: 0.06 },
  3: { meanTicks: 20, spreadTicks: 8, lapse: 0.01 },
};

/** The fastest a bot ever reacts, so even the hard bot is beatable by a quick human. */
export const MIN_REACTION_TICKS = 8;

/** Reaction delay in steps: a bell-shaped spread around the mean, never below the minimum. */
export const sampleReactionTicks = (setting: ReactionLevel, rng: Rng): number => {
  const bell = (rng.next() + rng.next() + rng.next()) / 1.5 - 1; // -1..1, centred on 0
  return Math.max(MIN_REACTION_TICKS, Math.round(setting.meanTicks + bell * setting.spreadTicks));
};

export interface ReactorModel<V, A> {
  /** Identifies the thing to react to, or null when there is nothing to react to. A new key is a new cue. */
  cue(view: V): string | null;
  /** The current fixed step, read from the view; used to time the reaction. */
  tick(view: V): number;
  /** What the bot does when it reacts. */
  respond(view: V, rng: Rng): A;
  levels?: LevelTable<ReactionLevel>;
}

/**
 * Scripted reactor for reaction and real-time games. It sees a cue, waits a level-dependent
 * reaction time, then sends one response through the normal action path. It answers each cue at
 * most once and returns null (no action) the rest of the time.
 */
export const createReactorBot = <V, A>(model: ReactorModel<V, A>): Bot<V, A | null> => {
  const levels = model.levels ?? DEFAULT_REACTION_LEVELS;
  let seenKey: string | null = null;
  let fireAt = 0;
  let answered = false;
  return {
    reset() {
      seenKey = null;
      answered = false;
    },
    pick(view: V, rng: Rng, level: BotLevel): A | null {
      const key = model.cue(view);
      const now = model.tick(view);
      if (key === null) {
        seenKey = null;
        return null;
      }
      const setting = levels[level];
      if (key !== seenKey) {
        seenKey = key;
        answered = false;
        fireAt = now + sampleReactionTicks(setting, rng);
        if (rng.chance(setting.lapse)) fireAt += setting.meanTicks * 2;
      }
      if (answered || now < fireAt) return null;
      answered = true;
      return model.respond(view, rng);
    },
  };
};
