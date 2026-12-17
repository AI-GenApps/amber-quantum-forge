import type { Rng } from "@web-games/kit";
import type { Bot, LevelTable } from "../../bot/types";
import type { GridView } from "../../kits/grid";
import { LINE_BOXES } from "./geometry";
import { pickHard } from "./hard";
import type { DotsAction, DotsState } from "./rules";
import {
  captures,
  cloneSim,
  completes,
  drawOn,
  type Sim,
  safe,
  simFrom,
  takeAll,
  undrawn,
} from "./sim";
import { SOLVE_LINES } from "./solve";

export type DotsView = GridView<DotsState>;

export interface DotsLevel {
  /** Probability that easy takes a free box it could take. */
  readonly takeChance: number;
  /** Probability of a random safe line instead of the planned one. */
  readonly randomSafe: number;
}

export const DOTS_LEVELS: LevelTable<DotsLevel> = {
  1: { takeChance: 0.7, randomSafe: 1 },
  2: { takeChance: 1, randomSafe: 0.05 },
  3: { takeChance: 1, randomSafe: 0 },
};

/** The line that hands the rival the fewest boxes: the shortest chain to open. */
const cheapestOpening = (sim: Sim, rng: Rng): number => {
  const costs = undrawn(sim).map((line) => {
    const after = cloneSim(sim);
    drawOn(after, line);
    return { line, cost: takeAll(after) };
  });
  const least = Math.min(...costs.map((entry) => entry.cost));
  return rng.pick(costs.filter((entry) => entry.cost === least)).line;
};

/** Among the safe lines, those beside the emptiest boxes, so lines spread out. */
const spreadOut = (sim: Sim, open: readonly number[], rng: Rng): number => {
  const load = (line: number): number =>
    (LINE_BOXES[line] ?? []).reduce((sum, box) => sum + (sim.sides[box] ?? 0), 0);
  const least = Math.min(...open.map(load));
  return rng.pick(open.filter((line) => load(line) === least));
};

const pickTake = (sim: Sim, rng: Rng): number => {
  const free = captures(sim);
  const double = free.filter((line) => completes(sim, line) === 2);
  return rng.pick(double.length > 0 ? double : free);
};

const pickEasy = (sim: Sim, rng: Rng): number => {
  if (captures(sim).length > 0 && rng.chance(DOTS_LEVELS[1].takeChance)) return pickTake(sim, rng);
  const open = safe(sim);
  return rng.pick(open.length > 0 ? open : undrawn(sim));
};

const pickMedium = (sim: Sim, rng: Rng): number => {
  if (captures(sim).length > 0) return pickTake(sim, rng);
  const open = safe(sim);
  if (open.length === 0) return cheapestOpening(sim, rng);
  return rng.chance(DOTS_LEVELS[2].randomSafe) ? rng.pick(open) : spreadOut(sim, open, rng);
};

/**
 * Bot class H, a custom search over the same lines a player can draw. Easy takes a free box seven
 * times in ten, draws a line that gives no third side and never plans chains. Medium always takes
 * free boxes, never gives a third side while it has a choice and opens the shortest chain when
 * forced. Hard adds the chain fight (parity of safe lines, the double-deal) and solves the game
 * exactly with 16 or fewer lines left.
 */
export const dotsBot: Bot<DotsView, DotsAction> = {
  pick(view, rng, level) {
    if (view.winner !== null) throw new Error("dots and boxes bot: no line left to draw");
    const sim = simFrom(view);
    const line =
      level === 1
        ? pickEasy(sim, rng)
        : level === 2
          ? pickMedium(sim, rng)
          : pickHard(sim, rng, SOLVE_LINES);
    return { line };
  },
};
