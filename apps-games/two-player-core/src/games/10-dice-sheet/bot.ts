import type { Rng } from "@web-games/kit";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import {
  bestRow,
  bestRows,
  createContext,
  type EvalContext,
  holdChoices,
  maskOf,
  pointsFor,
} from "./eval";
import { DICE_COUNT, type SheetConfig } from "./sheet";
import type { DiceAction, DiceView } from "./types";

/** The numbers that make one bot level. */
export interface DiceBotLevel {
  /** Rolls ahead the bot plans (0 means it does not plan: it keeps the most common face). */
  readonly lookahead: 0 | 1 | 2;
  /** How much of the upper bonus it counts when it picks a row. */
  readonly bonusWeight: number;
  /** Chance per turn that it keeps rolling to the third roll (easy bot only). */
  readonly keepRolling: number;
  /** Chance per decision of a random hold choice (medium) or a random row (easy). */
  readonly randomHold: number;
  readonly randomRow: number;
}

export const DICE_BOT_LEVELS: LevelTable<DiceBotLevel> = {
  1: { lookahead: 0, bonusWeight: 0, keepRolling: 0.7, randomHold: 0, randomRow: 0.2 },
  2: { lookahead: 1, bonusWeight: 0.6, keepRolling: 1, randomHold: 0.08, randomRow: 0 },
  3: { lookahead: 2, bonusWeight: 1, keepRolling: 1, randomHold: 0, randomRow: 0 },
};

/** What the bot decided for the dice in front of it: stop and write a row, or roll with a hold set. */
interface Plan {
  readonly rolling: boolean;
  readonly mask: readonly boolean[];
  readonly row: number;
}

const openRows = (view: DiceView): number[] => {
  const entries = view.sheets[view.you];
  return entries.flatMap((value, row) => (value === null ? [row] : []));
};

/** Keeps the dice that show the most common face (ties: the higher face). */
const commonFaceMask = (dice: readonly number[]): boolean[] => {
  const counts = new Map<number, number>();
  for (const d of dice) counts.set(d, (counts.get(d) ?? 0) + 1);
  let face = 0;
  let size = 0;
  for (const [f, c] of counts) {
    if (c > size || (c === size && f > face)) {
      face = f;
      size = c;
    }
  }
  return dice.map((d) => d === face);
};

/** Picks one of `items` that are tied for best, using the bot's own generator. */
const tieBreak = (items: readonly number[], rng: Rng): number => rng.pick(items);

/**
 * Class M bot for every dice-sheet game: the same inputs a player has (roll, hold, score), chosen
 * by weighing each hold choice by the expected value of the best row it can reach. It reads only
 * the public view, and keeps one plan per set of dice so a hold choice is not re-thought after
 * each toggle. One instance per seat.
 */
export const createDiceSheetBot = (
  config: SheetConfig,
  levels: LevelTable<DiceBotLevel> = DICE_BOT_LEVELS,
): Bot<DiceView, DiceAction> => {
  let memo: { key: string; plan: Plan } | null = null;
  let keepRolling: { turnNo: number; keep: boolean } | null = null;

  const easyPlan = (view: DiceView, rng: Rng, level: DiceBotLevel): Plan => {
    const open = openRows(view);
    if (keepRolling?.turnNo !== view.turnNo) {
      keepRolling = { turnNo: view.turnNo, keep: rng.chance(level.keepRolling) };
    }
    const mask = commonFaceMask(view.dice);
    const everyDieHeld = mask.every(Boolean);
    const points = open.map((row) => pointsFor(config, row, view.dice));
    const top = Math.max(...points);
    const best = open.filter((_, i) => points[i] === top);
    const row = rng.chance(level.randomRow) ? rng.pick(open) : tieBreak(best, rng);
    return { rolling: keepRolling.keep && !everyDieHeld, mask, row };
  };

  const plannedPlan = (view: DiceView, rng: Rng, level: DiceBotLevel): Plan => {
    const open = openRows(view);
    const upperSum = view.upper[view.you];
    const ctx: EvalContext = createContext(config, open, upperSum, level.bonusWeight);
    const stop = bestRow(ctx, view.dice);
    const row = tieBreak(bestRows(ctx, view.dice), rng);
    const depth = level.lookahead === 2 && view.rollsLeft >= 2 ? 2 : 1;
    const choices = holdChoices(ctx, view.dice, depth);
    const top = Math.max(...choices.map((c) => c.value));
    const bits = tieBreak(
      choices.filter((c) => c.value >= top - 1e-9).map((c) => c.bits),
      rng,
    );
    const rolling = top > stop.value + 1e-9;
    const randomHold = rolling && rng.chance(level.randomHold);
    return { rolling, mask: maskOf(randomHold ? rng.int(2 ** DICE_COUNT) : bits), row };
  };

  const planFor = (view: DiceView, rng: Rng, level: BotLevel): Plan => {
    const key = `${view.turnNo}:${view.rollsLeft}:${view.dice.join("")}`;
    if (memo?.key === key) return memo.plan;
    const setting = levels[level];
    const plan =
      setting.lookahead === 0 ? easyPlan(view, rng, setting) : plannedPlan(view, rng, setting);
    memo = { key, plan };
    return plan;
  };

  return {
    reset() {
      memo = null;
      keepRolling = null;
    },
    pick(view, rng, level) {
      if (view.turn !== view.you) {
        throw new Error(`dice bot: it is not ${view.you}'s turn`);
      }
      if (!view.rolled) return { type: "roll" };
      const plan = planFor(view, rng, level);
      if (view.rollsLeft > 0 && plan.rolling) {
        const die = view.held.findIndex((held, i) => held !== plan.mask[i]);
        return die >= 0 ? { type: "hold", die } : { type: "roll" };
      }
      return { type: "score", row: plan.row };
    },
  };
};
