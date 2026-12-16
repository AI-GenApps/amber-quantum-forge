import type { Rng } from "@web-games/kit";
import type { Bot, BotLevel, LevelTable } from "./types";

/** What a scoring bot needs: a list of candidate actions and a value for each one. */
export interface ScoringModel<V, A> {
  /** Actions the seat could submit now; must not be empty. */
  candidates(view: V, rng: Rng): readonly A[];
  /** How good the action looks for the bot's seat; larger is better. */
  score(view: V, action: A): number;
}

export interface HeuristicLevel {
  /** Noise added to each score, as a fraction of the spread between best and worst candidate. */
  noise: number;
  /** Probability of ignoring the scores and playing a random candidate. */
  random: number;
}

export const DEFAULT_HEURISTIC_LEVELS: LevelTable<HeuristicLevel> = {
  1: { noise: 0.9, random: 0.25 },
  2: { noise: 0.35, random: 0.05 },
  3: { noise: 0.04, random: 0 },
};

/** Heuristic scorer for card, dice and aim games: best-scoring candidate, blurred by the level. */
export const createHeuristicBot = <V, A>(
  model: ScoringModel<V, A>,
  levels: LevelTable<HeuristicLevel> = DEFAULT_HEURISTIC_LEVELS,
): Bot<V, A> => ({
  pick(view: V, rng: Rng, level: BotLevel): A {
    const candidates = model.candidates(view, rng);
    if (candidates.length === 0) throw new Error("heuristic bot: no candidate action");
    const setting = levels[level];
    if (candidates.length === 1 || rng.chance(setting.random)) return rng.pick(candidates);
    const scores = candidates.map((action) => model.score(view, action));
    const spread = Math.max(...scores) - Math.min(...scores) || 1;
    let best = 0;
    let bestValue = Number.NEGATIVE_INFINITY;
    scores.forEach((value, index) => {
      const noisy = value + rng.float(-1, 1) * setting.noise * spread;
      if (noisy > bestValue) {
        bestValue = noisy;
        best = index;
      }
    });
    return candidates[best] as A;
  },
});
