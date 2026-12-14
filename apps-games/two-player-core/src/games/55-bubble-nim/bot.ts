import type { Bot } from "../../bot/types";
import type { GridView } from "../../kits/grid";
import { allRuns, type NimAction, type NimState, pressRun, stretchLengths } from "./rules";
import { isWinning } from "./solver";

export type NimView = GridView<NimState>;

/** Easy: share of turns limited to runs of 1 to 3 bubbles, and of turns that play the winning move. */
export const EASY_SHORT_CHANCE = 0.7;
export const EASY_SOLVE_CHANCE = 0.2;
/** Medium: bubbles left at or below which it plays the winning move, and its random-turn share. */
export const MEDIUM_SOLVE_BELOW = 12;
export const MEDIUM_RANDOM_CHANCE = 0.15;
export const SHORT_RUN = 3;

const runSize = (action: NimAction): number => action.to - action.from + 1;

/** Moves that leave the rival in a lost position (empty when the mover is lost). */
export const winningRuns = (view: NimView): NimAction[] =>
  allRuns(view).filter(
    (action) => !isWinning(stretchLengths(pressRun(view, view.you, action).pressed)),
  );

/**
 * Bot class H: the exact solver. Easy plays a random run (short runs most of the time) and now
 * and then the winning move; medium plays the winning move once 12 or fewer bubbles are left and
 * otherwise random runs; hard always plays a winning move, and when it is lost it keeps the most
 * bubbles in play so a slip by the player can still turn the game. Equal moves are broken with the
 * bot's own rng. It submits `{ row, from, to }` exactly like a press and release.
 */
export const nimBot: Bot<NimView, NimAction> = {
  pick(view, rng, level) {
    const runs = allRuns(view);
    if (runs.length === 0) throw new Error("bubble nim bot: no run to press");
    const winning = (): NimAction[] => winningRuns(view);
    if (level === 3) {
      const wins = winning();
      if (wins.length > 0) return rng.pick(wins);
      const smallest = Math.min(...runs.map(runSize));
      return rng.pick(runs.filter((run) => runSize(run) === smallest));
    }
    const solveNow =
      level === 2
        ? view.left <= MEDIUM_SOLVE_BELOW && !rng.chance(MEDIUM_RANDOM_CHANCE)
        : rng.chance(EASY_SOLVE_CHANCE);
    if (solveNow) {
      const wins = winning();
      if (wins.length > 0) return rng.pick(wins);
    }
    const short = runs.filter((run) => runSize(run) <= SHORT_RUN);
    return rng.pick(level === 1 && rng.chance(EASY_SHORT_CHANCE) ? short : runs);
  },
};
