import type { Rng } from "@web-games/kit";
import { sampleReactionTicks } from "../../bot/reactor";
import type { Bot, LevelTable } from "../../bot/types";
import { findTrios, isTrio } from "./cards";
import type { TriAction, TriView } from "./state";

export interface TriBotLevel {
  /** Mean and spread of the search time with one trio on the table, in steps (60 per second). */
  readonly meanTicks: number;
  readonly spreadTicks: number;
  /** Chance the bot claims a group that is not a trio. */
  readonly wrong: number;
  /** Chance the bot gets distracted and waits three extra search times before it claims. */
  readonly lapse: number;
}

/** Easy 11 s, medium 6.5 s, hard 3.5 s (all divided by the square root of the trios in view). */
export const TRI_BOT_LEVELS: LevelTable<TriBotLevel> = {
  1: { meanTicks: 660, spreadTicks: 180, wrong: 0.15, lapse: 0.08 },
  2: { meanTicks: 390, spreadTicks: 120, wrong: 0.06, lapse: 0.03 },
  3: { meanTicks: 210, spreadTicks: 60, wrong: 0.02, lapse: 0 },
};

/** 0.35 s between the three taps. */
export const PICK_GAP_TICKS = 21;
/** A distracted bot waits this many extra search times. */
export const LAPSE_FACTOR = 3;

/** The three table indexes the bot will tap: a real trio, or sometimes a deliberate miss. */
const choosePlan = (view: TriView, rng: Rng, setting: TriBotLevel): readonly number[] => {
  const trios = findTrios(view.table);
  if (!rng.chance(setting.wrong)) return rng.pick(trios);
  const misses: [number, number, number][] = [];
  const n = view.table.length;
  for (let i = 0; i < n; i += 1) {
    for (let j = i + 1; j < n; j += 1) {
      for (let k = j + 1; k < n; k += 1) {
        const [a, b, c] = [view.table[i], view.table[j], view.table[k]] as [number, number, number];
        if (!isTrio(a, b, c)) misses.push([i, j, k]);
      }
    }
  }
  return misses.length > 0 ? rng.pick(misses) : rng.pick(trios);
};

/**
 * Scripted reaction bot (class E). When the table opens it waits a search time (shorter when more
 * trios are in view), presses claim, then taps the three cards 0.35 s apart, all through the normal
 * actions. It reads only the public view. If the rival claims first it drops its plan and waits
 * for the table to open again. Make one per seat: it holds a timer.
 */
export const createTriBot = (
  levels: LevelTable<TriBotLevel> = TRI_BOT_LEVELS,
): Bot<TriView, TriAction | null> => {
  let seenEpoch: number | null = null;
  let fireAt = 0;
  let plan: readonly number[] | null = null;
  let nextPickAt = 0;
  return {
    reset() {
      seenEpoch = null;
      plan = null;
    },
    pick(view, rng, level) {
      if (view.winner !== null || view.over) return null;
      const setting = levels[level];
      const claim = view.claim;
      if (claim !== null) {
        seenEpoch = null;
        if (claim.seat !== view.you) {
          plan = null;
          return null;
        }
        if (plan === null) {
          plan = choosePlan(view, rng, setting);
          nextPickAt = view.tick + PICK_GAP_TICKS;
        }
        const next = plan.find((index) => !claim.picks.includes(index));
        if (next === undefined || view.tick < nextPickAt) return null;
        nextPickAt = view.tick + PICK_GAP_TICKS;
        return { type: "pick", card: next };
      }
      plan = null;
      if (view.cooldown > 0) {
        seenEpoch = null;
        return null;
      }
      if (seenEpoch !== view.epoch) {
        seenEpoch = view.epoch;
        const shrink = Math.sqrt(Math.max(1, findTrios(view.table).length));
        const search = sampleReactionTicks(
          {
            meanTicks: setting.meanTicks / shrink,
            spreadTicks: setting.spreadTicks / shrink,
            lapse: 0,
          },
          rng,
        );
        const extra = rng.chance(setting.lapse) ? LAPSE_FACTOR * (setting.meanTicks / shrink) : 0;
        fireAt = view.tick + search + extra;
      }
      return view.tick >= fireAt ? { type: "claim" } : null;
    },
  };
};
