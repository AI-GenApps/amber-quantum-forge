import type { Bot, LevelTable } from "../../bot/types";
import type { ToppingAction, ToppingView } from "./types";
import { TOPPING_COUNT } from "./types";

export interface ToppingBotLevel {
  /** Chance each spot of the demo is remembered; a forgotten spot gets a random topping. */
  readonly remember: number;
  /** Steps between two taps. */
  readonly gapTicks: number;
  /** Steps from the last tap to ringing the bell. */
  readonly bellTicks: number;
}

/** Easy: 0.70 recall, 0.6 s taps, bell after 1.2 s. Medium: 0.88, 0.45 s, 0.9 s. Hard: 0.97, 0.30 s, 0.6 s. */
export const TOPPING_BOT_LEVELS: LevelTable<ToppingBotLevel> = {
  1: { remember: 0.7, gapTicks: 36, bellTicks: 72 },
  2: { remember: 0.88, gapTicks: 27, bellTicks: 54 },
  3: { remember: 0.97, gapTicks: 18, bellTicks: 36 },
};

/** Steps (0.8 s) after the build phase opens before the bot starts; the level's gap comes on top. */
export const BOT_START_TICKS = 48;

interface Step {
  /** Steps since the build phase opened at which the action is due. */
  readonly at: number;
  readonly action: ToppingAction;
}

/**
 * The scripted reactor for Topping Memory. It watches the demo through its own view and writes the
 * pattern down; when the build phase opens it replays it with its memory errors, then rings the
 * bell. It never undoes and never looks at the rival's pizza (its view holds only a count).
 * One instance per seat: it keeps what it saw, and `reset` clears it at every round.
 */
export const createToppingBot = (
  levels: LevelTable<ToppingBotLevel> = TOPPING_BOT_LEVELS,
): Bot<ToppingView, ToppingAction | null> => {
  let recorded: number[] = [];
  let plan: readonly Step[] | null = null;
  let next = 0;
  let lastTick = -1;
  const forget = (): void => {
    recorded = [];
    plan = null;
    next = 0;
    lastTick = -1;
  };
  return {
    reset: forget,
    pick(view, rng, level) {
      if (view.tick < lastTick) forget();
      lastTick = view.tick;
      if (view.phase === "over") return null;
      if (view.demo !== null && view.demo.length > recorded.length) recorded = [...view.demo];
      if (view.phase !== "build" || view.buildTicks === null) return null;
      if (plan === null) {
        const setting = levels[level];
        const steps: Step[] = [];
        let at = BOT_START_TICKS;
        for (let spot = 0; spot < view.k; spot += 1) {
          at += setting.gapTicks;
          const known = recorded[spot];
          const topping =
            known !== undefined && rng.chance(setting.remember) ? known : rng.int(TOPPING_COUNT);
          steps.push({ at, action: { type: "place", topping } });
        }
        steps.push({ at: at + setting.bellTicks, action: { type: "bell" } });
        plan = steps;
      }
      const due = plan[next];
      if (due === undefined || view.buildTicks < due.at) return null;
      next += 1;
      return due.action;
    },
  };
};
