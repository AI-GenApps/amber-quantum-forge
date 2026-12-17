import type { Rng } from "@web-games/kit";
import { alphaBeta, type SearchModel } from "../../bot/minimax";

/** Values closer than this count as equal when collecting the tied best actions. */
const EPSILON = 1e-9;

/**
 * Iterative deepening with the minimax kit's alpha-beta: searches 1 ply, 2 plies, and so on up to
 * `maxDepth`, all inside one node budget (the core has no clock, so nodes stand in for time). A depth
 * that runs out of budget is thrown away, so every compared value comes from the same depth. Equal best
 * actions are broken with the bot's own generator. Best actions are tried first at the next depth.
 */
export const pickDeepening = <V, A>(
  model: SearchModel<V, A>,
  view: V,
  rng: Rng,
  maxDepth: number,
  maxNodes: number,
): A => {
  let actions = model.actions(view);
  if (actions.length === 0) throw new Error("search bot: no legal action in this position");
  if (actions.length === 1) return actions[0] as A;
  const seat = model.seatOf(view);
  const budget = { nodes: maxNodes };
  let best: readonly A[] = actions;
  for (let depth = 1; depth <= maxDepth; depth += 1) {
    const values: number[] = [];
    let bestValue = Number.NEGATIVE_INFINITY;
    let ties: A[] = [];
    for (const action of actions) {
      const child = model.play(view, action);
      const value = alphaBeta(model, child, depth - 1, seat, budget, bestValue - EPSILON);
      if (budget.nodes <= 0) return rng.pick(best);
      values.push(value);
      if (value > bestValue + EPSILON) {
        bestValue = value;
        ties = [action];
      } else if (value >= bestValue - EPSILON) {
        ties.push(action);
      }
    }
    best = ties;
    const order = actions
      .map((_, i) => i)
      .sort((a, b) => (values[b] as number) - (values[a] as number));
    actions = order.map((i) => actions[i] as A);
  }
  return rng.pick(best);
};
