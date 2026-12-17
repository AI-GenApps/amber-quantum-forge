import type { Rng } from "@web-games/kit";
import { createReactorBot, type ReactionLevel } from "../../bot/reactor";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import type { GemAction, GemView } from "./types";

export interface GemBotLevel extends ReactionLevel {
  /** Chance of twitching (a false start) at a decoy flicker. */
  readonly twitch: number;
}

/** Reaction after the lid opens: easy 0.7 s, medium 0.45 s, hard 0.3 s. `lapse` is the chance of not grabbing in time. */
export const GEM_BOT_LEVELS: LevelTable<GemBotLevel> = {
  1: { meanTicks: 42, spreadTicks: 12, lapse: 0.06, twitch: 0.08 },
  2: { meanTicks: 27, spreadTicks: 7, lapse: 0.02, twitch: 0.03 },
  3: { meanTicks: 18, spreadTicks: 4, lapse: 0, twitch: 0.005 },
};

/** A twitch comes this many steps into the flicker. */
export const TWITCH_DELAY_TICKS = 6;

/**
 * Scripted reactor (class E). The cue is the lid opening, read from its own view. It never reacts to
 * a flicker on purpose, but may twitch at one (a false start), which keeps easy bots beatable. It
 * grabs through the normal `grab` action. Make one per seat: it holds a reaction timer.
 */
export const createGemBot = (
  levels: LevelTable<GemBotLevel> = GEM_BOT_LEVELS,
): Bot<GemView, GemAction | null> => {
  const reactor = createReactorBot<GemView, GemAction>({
    levels,
    cue: (view) => (view.phase === "cued" ? `lid:${view.arms}` : null),
    tick: (view) => view.tick,
    respond: () => ({ type: "grab" }),
  });
  let seenFlicker = "";
  let twitchAt: number | null = null;
  return {
    reset() {
      reactor.reset?.();
      seenFlicker = "";
      twitchAt = null;
    },
    pick(view: GemView, rng: Rng, level: BotLevel): GemAction | null {
      if (view.phase !== "waiting") {
        twitchAt = null;
        return reactor.pick(view, rng, level);
      }
      if (view.flicker) {
        const key = `${view.arms}:${view.flickerCount}`;
        if (key !== seenFlicker) {
          seenFlicker = key;
          if (rng.chance(levels[level].twitch)) twitchAt = view.tick + TWITCH_DELAY_TICKS;
        }
      }
      if (twitchAt === null || view.tick < twitchAt) return null;
      twitchAt = null;
      return { type: "grab" };
    },
  };
};
