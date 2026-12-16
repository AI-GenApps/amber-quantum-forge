import { MIN_REACTION_TICKS, sampleReactionTicks } from "../../bot/reactor";
import type { Bot, LevelTable } from "../../bot/types";
import { solve } from "./questions";
import type { MathAction, MathView } from "./rules";

/** How one bot level solves: time in fixed steps (60 a second), and how often it gets it right. */
export interface SolverLevel {
  readonly meanTicks: number;
  readonly spreadTicks: number;
  /** Chance of tapping the true answer (otherwise a random wrong option). */
  readonly accuracy: number;
  /** Chance of not answering this question at all. */
  readonly lapse: number;
}

export const SOLVERS: LevelTable<SolverLevel> = {
  1: { meanTicks: 156, spreadTicks: 48, accuracy: 0.7, lapse: 0.06 },
  2: { meanTicks: 108, spreadTicks: 30, accuracy: 0.85, lapse: 0.03 },
  3: { meanTicks: 72, spreadTicks: 18, accuracy: 0.95, lapse: 0 },
};

/** Extra solving time for a multiplication: 0.4 seconds. */
export const PRODUCT_EXTRA_TICKS = 24;

export { MIN_REACTION_TICKS };

/**
 * Bot class E: a reactor with accuracy. For each question it picks a solve time (the level's mean
 * plus 0.4 s for a product, never under the reactor floor), works out the true answer from the
 * public expression, and taps it, or a wrong option at the level's error rate, or nothing at all
 * on a lapse. The tap is an ordinary `{ answer }`. It keeps one plan in a closure, so each seat
 * needs its own instance; the runner calls `reset` at the start of every round.
 */
export const createMathBot = (): Bot<MathView, MathAction | null> => {
  let seen: number | null = null;
  let fireAt = 0;
  let plan: MathAction | null = null;
  let fired = false;
  return {
    reset() {
      seen = null;
      fired = false;
    },
    pick(view, rng, level) {
      if (view.phase !== "open" || view.winner !== null) {
        seen = null;
        return null;
      }
      if (view.index !== seen) {
        seen = view.index;
        fired = false;
        const solver = SOLVERS[level];
        const extra = view.expression.op === "x" ? PRODUCT_EXTRA_TICKS : 0;
        fireAt =
          view.tick +
          sampleReactionTicks(
            { meanTicks: solver.meanTicks + extra, spreadTicks: solver.spreadTicks, lapse: 0 },
            rng,
          );
        const truth = view.options.indexOf(solve(view.expression));
        const wrong = [0, 1, 2].filter((option) => option !== truth);
        const answer = rng.chance(solver.accuracy) ? truth : rng.pick(wrong);
        plan = rng.chance(solver.lapse) ? null : { answer };
      }
      if (fired || view.tick < fireAt) return null;
      fired = true;
      return plan;
    },
  };
};
