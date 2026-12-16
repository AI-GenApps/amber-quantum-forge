import type { Rng } from "@web-games/kit";
import type { Seat } from "../match/seats";
import type { Bot, BotLevel, LevelTable } from "./types";

/** What a search bot needs to know about a perfect-information, turn-based game. */
export interface SearchModel<V, A> {
  /** The seat this bot plays, read from its own view. */
  seatOf(view: V): Seat;
  /** The seat that acts in this position. */
  turnOf(view: V): Seat;
  /** Every legal action for the seat to move; an empty list means the position is terminal. */
  actions(view: V): readonly A[];
  /** The position after the action. Must not change `view`. */
  play(view: V, action: A): V;
  /** Final value for `seat` (win large, loss negative, draw 0), or null while the game runs. */
  terminal(view: V, seat: Seat): number | null;
  /** Heuristic value of an unfinished position for `seat`; larger is better. */
  evaluate(view: V, seat: Seat): number;
}

export interface MinimaxLevel {
  /** Search depth in plies. */
  depth: number;
  /** Probability of playing a random legal action instead of the best one. */
  blunder: number;
}

export interface MinimaxOptions {
  levels?: LevelTable<MinimaxLevel>;
  /** Positions searched per decision before falling back to evaluation. */
  maxNodes?: number;
}

export const DEFAULT_MINIMAX_LEVELS: LevelTable<MinimaxLevel> = {
  1: { depth: 1, blunder: 0.35 },
  2: { depth: 3, blunder: 0.1 },
  3: { depth: 6, blunder: 0 },
};

export const DEFAULT_MAX_NODES = 40_000;

interface Budget {
  nodes: number;
}

/** Alpha-beta over `model` from the point of view of `seat`; returns that seat's value. */
export const alphaBeta = <V, A>(
  model: SearchModel<V, A>,
  view: V,
  depth: number,
  seat: Seat,
  budget: Budget = { nodes: DEFAULT_MAX_NODES },
  alpha = Number.NEGATIVE_INFINITY,
  beta = Number.POSITIVE_INFINITY,
): number => {
  budget.nodes -= 1;
  const done = model.terminal(view, seat);
  if (done !== null) return done;
  const actions = model.actions(view);
  if (depth <= 0 || budget.nodes <= 0 || actions.length === 0) return model.evaluate(view, seat);
  const maximizing = model.turnOf(view) === seat;
  let low = alpha;
  let high = beta;
  let best = maximizing ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY;
  for (const action of actions) {
    const value = alphaBeta(model, model.play(view, action), depth - 1, seat, budget, low, high);
    if (maximizing) {
      best = Math.max(best, value);
      low = Math.max(low, best);
    } else {
      best = Math.min(best, value);
      high = Math.min(high, best);
    }
    if (high <= low) break;
  }
  return best;
};

/** Minimax bot with alpha-beta pruning, for grid-turn games. Level sets depth and blunder rate. */
export const createMinimaxBot = <V, A>(
  model: SearchModel<V, A>,
  options: MinimaxOptions = {},
): Bot<V, A> => {
  const levels = options.levels ?? DEFAULT_MINIMAX_LEVELS;
  const maxNodes = options.maxNodes ?? DEFAULT_MAX_NODES;
  return {
    pick(view: V, rng: Rng, level: BotLevel): A {
      const actions = model.actions(view);
      if (actions.length === 0) throw new Error("minimax bot: no legal action in this position");
      const setting = levels[level];
      if (actions.length === 1 || rng.chance(setting.blunder)) return rng.pick(actions);
      const seat = model.seatOf(view);
      // Each root action gets its own share of the node budget and the full alpha-beta range, so ties are
      // detected exactly and a wide first move cannot starve the later ones.
      const share = Math.max(1, Math.floor(maxNodes / actions.length));
      let bestValue = Number.NEGATIVE_INFINITY;
      let best: A[] = [];
      for (const action of actions) {
        const next = model.play(view, action);
        const value = alphaBeta(model, next, setting.depth - 1, seat, { nodes: share });
        if (value > bestValue) {
          bestValue = value;
          best = [action];
        } else if (value === bestValue) {
          best.push(action);
        }
      }
      return rng.pick(best);
    },
  };
};
