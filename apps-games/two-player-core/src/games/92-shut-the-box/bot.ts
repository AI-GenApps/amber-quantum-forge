import type { Bot, LevelTable } from "../../bot/types";
import { beatChances, expectedScores, maskAfter } from "./solver";
import { subsetsSumming } from "./tiles";
import type { ShutAction, ShutView } from "./types";

/** Medium shuts a random set this often. */
export const MEDIUM_RANDOM_CHANCE = 0.1;
/** Easy prefers the sets with the fewest tiles this often. */
export const EASY_FEWEST_CHANCE = 0.5;

/** Steps a turn-based bot waits per level: 0.9 s, 0.7 s and 0.5 s. */
export const SHUT_THINK_TICKS: LevelTable<number> = { 1: 54, 2: 42, 3: 30 };

const ROLL: ShutAction = { type: "roll" };

/** Every set of open tiles that adds up to the last roll. */
export const matchingSets = (view: ShutView): number[][] => {
  if (view.dice === null) return [];
  return subsetsSumming(view.open[view.you], view.dice[0] + view.dice[1]);
};

const toAction = (tiles: readonly number[]): ShutAction => ({ type: "shut", tiles });

const highestThenFewest = (sets: readonly number[][]): number[] => {
  let best = sets[0] as number[];
  for (const set of sets) {
    const top = set[set.length - 1] as number;
    const bestTop = best[best.length - 1] as number;
    if (top > bestTop || (top === bestTop && set.length < best.length)) best = set;
  }
  return best;
};

/** Hard: the set with the lowest expected score, or the best chance to finish below the target. */
const exactSet = (view: ShutView, sets: readonly number[][]): number[] => {
  const open = view.open[view.you];
  const expectation = expectedScores();
  const beat = view.target === null ? null : beatChances(view.target);
  let best = sets[0] as number[];
  let bestChance = -1;
  let bestExpected = Number.POSITIVE_INFINITY;
  for (const set of sets) {
    const mask = maskAfter(open, set);
    const chance = beat === null ? 0 : (beat[mask] as number);
    const value = expectation[mask] as number;
    if (
      chance > bestChance + 1e-12 ||
      (Math.abs(chance - bestChance) <= 1e-12 && value < bestExpected)
    ) {
      best = set;
      bestChance = chance;
      bestExpected = value;
    }
  }
  return best;
};

/**
 * Bot class M. Easy picks a matching set at random (half the time among the smallest sets);
 * medium shuts the set with the highest tile, with a few random sets; hard looks every set up in
 * an exact table of the expected score, or, as the second seat, of the chance to beat the first
 * seat's score. It reads only the public view and acts through the same roll and shut actions.
 */
export const shutBot: Bot<ShutView, ShutAction | null> = {
  pick(view, rng, level) {
    if (view.phase === "done" || view.turn !== view.you) return null;
    if (view.phase === "roll") return ROLL;
    const sets = matchingSets(view);
    if (sets.length === 0) throw new Error("shut the box bot: no set matches the roll");
    if (level === 1) {
      if (rng.chance(EASY_FEWEST_CHANCE)) {
        const fewest = Math.min(...sets.map((set) => set.length));
        return toAction(rng.pick(sets.filter((set) => set.length === fewest)));
      }
      return toAction(rng.pick(sets));
    }
    if (level === 2) {
      return toAction(rng.chance(MEDIUM_RANDOM_CHANCE) ? rng.pick(sets) : highestThenFewest(sets));
    }
    return toAction(exactSet(view, sets));
  },
};
