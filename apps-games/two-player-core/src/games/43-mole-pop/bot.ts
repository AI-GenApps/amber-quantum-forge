import type { Rng } from "@web-games/kit";
import { sampleReactionTicks } from "../../bot/reactor";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { HIT_DELAY_TICKS, isHittable } from "./rules";
import type { MoleAction, MoleView } from "./types";

export interface MoleBotLevel {
  /** Reaction time in steps (60 per second): mean and spread. */
  readonly meanTicks: number;
  readonly spreadTicks: number;
  /** Chance a mole of its own colour is never answered. */
  readonly lapse: number;
  /** Chance it taps a mole of the other colour. */
  readonly wrong: number;
}

/** Easy 0.8 s, medium 0.55 s, hard 0.38 s. */
export const MOLE_BOT_LEVELS: LevelTable<MoleBotLevel> = {
  1: { meanTicks: 48, spreadTicks: 15, lapse: 0.25, wrong: 0.06 },
  2: { meanTicks: 33, spreadTicks: 9, lapse: 0.1, wrong: 0.03 },
  3: { meanTicks: 23, spreadTicks: 6, lapse: 0.03, wrong: 0.01 },
};

/** At most one mole every 0.25 s. */
export const MIN_GAP_TICKS = 15;

/**
 * Scripted reactor (class E) for several moles at once. Each new mole in the bot's own half is
 * given a decision the first time it is seen: answer it after a reaction time, or skip it. The bot
 * only reads its own view and taps through the normal `tap` action. Make one per seat.
 */
export const createMoleBot = (
  levels: LevelTable<MoleBotLevel> = MOLE_BOT_LEVELS,
): Bot<MoleView, MoleAction | null> => {
  /** mole id -> step at which to tap it (null: skip). */
  const plans = new Map<number, number | null>();
  let lastTap = Number.NEGATIVE_INFINITY;
  return {
    reset() {
      plans.clear();
      lastTap = Number.NEGATIVE_INFINITY;
    },
    pick(view: MoleView, rng: Rng, level: BotLevel): MoleAction | null {
      const setting = levels[level];
      const now = view.tick;
      const live = new Set(view.moles.map((mole) => mole.id));
      for (const id of [...plans.keys()]) if (!live.has(id)) plans.delete(id);
      for (const mole of view.moles) {
        if (plans.has(mole.id) || mole.hitAt !== null) continue;
        const answer =
          mole.kind === "mine" ? !rng.chance(setting.lapse) : rng.chance(setting.wrong);
        const delay = sampleReactionTicks({ ...setting, lapse: 0 }, rng);
        plans.set(mole.id, answer ? Math.max(mole.bornAt + HIT_DELAY_TICKS, now + delay) : null);
      }
      if (now - lastTap < MIN_GAP_TICKS) return null;
      let best: { hole: number; id: number; at: number } | null = null;
      for (const mole of view.moles) {
        const at = plans.get(mole.id);
        if (at === null || at === undefined || at > now || !isHittable(mole, now)) continue;
        if (best === null || at < best.at) best = { hole: mole.hole, id: mole.id, at };
      }
      if (best === null) return null;
      plans.set(best.id, null);
      lastTap = now;
      return { type: "tap", hole: best.hole };
    },
  };
};
