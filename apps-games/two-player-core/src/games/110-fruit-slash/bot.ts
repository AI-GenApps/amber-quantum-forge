import type { Rng } from "@web-games/kit";
import { createReactorBot, type ReactionLevel } from "../../bot/reactor";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import type { SlashAction, SlashView } from "./types";

export interface SlashBotLevel extends ReactionLevel {
  /** Chance of mistaking a decoy for a fruit. */
  readonly mistake: number;
}

/** Reaction to a fruit: easy 0.8 s, medium 0.5 s, hard 0.33 s. `lapse` is the chance of missing the fruit. */
export const SLASH_BOT_LEVELS: LevelTable<SlashBotLevel> = {
  1: { meanTicks: 48, spreadTicks: 15, lapse: 0.08, mistake: 0.1 },
  2: { meanTicks: 30, spreadTicks: 9, lapse: 0.03, mistake: 0.04 },
  3: { meanTicks: 20, spreadTicks: 5, lapse: 0, mistake: 0.01 },
};

/**
 * Scripted reactor (class E). The cue is a fruit in the centre, read from its own view. It never
 * taps on a gap or on a decoy on purpose; with a small chance it takes a decoy for a fruit, once.
 * It slashes through the normal `slash` action. Make one per seat: it holds a reaction timer.
 */
export const createSlashBot = (
  levels: LevelTable<SlashBotLevel> = SLASH_BOT_LEVELS,
): Bot<SlashView, SlashAction | null> => {
  /** The decoy (by icon number) the bot has taken for a fruit; -1 for none. */
  let fooled = -1;
  let judged = -1;
  const reactor = createReactorBot<SlashView, SlashAction>({
    levels,
    cue: (view) =>
      view.phase === "icon" &&
      view.lock === 0 &&
      (view.icon?.kind === "fruit" || view.shown === fooled)
        ? `icon:${view.shown}`
        : null,
    tick: (view) => view.tick,
    respond: () => ({ type: "slash" }),
  });
  return {
    reset() {
      reactor.reset?.();
      fooled = -1;
      judged = -1;
    },
    pick(view: SlashView, rng: Rng, level: BotLevel): SlashAction | null {
      if (view.phase === "icon" && view.shown !== judged) {
        judged = view.shown;
        if (view.icon?.kind === "decoy" && rng.chance(levels[level].mistake)) fooled = view.shown;
      }
      const action = reactor.pick(view, rng, level);
      if (action !== null && view.icon?.kind === "decoy") fooled = -1;
      return action;
    },
  };
};
