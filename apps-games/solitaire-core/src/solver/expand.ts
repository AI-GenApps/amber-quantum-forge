import { applySafeMoves } from "../auto";
import { rankOf, sameSuitRunLength, suitOf } from "../cards";
import { applyMove, legalMoves } from "../game";
import { move } from "../moves";
import type { GameState, Move } from "../types";
import type { Successor } from "./types";

const joinMove = (state: GameState): Move | null => {
  const tableau = state.tableau;
  for (let i = 0; i < tableau.length; i++) {
    const source = tableau[i] as readonly number[];
    const run = sameSuitRunLength(source, state.down[i] as number);
    if (run === 0) continue;
    const head = source[source.length - run] as number;
    if (run === source.length && (state.down[i] as number) === 0) continue;
    for (let j = 0; j < tableau.length; j++) {
      const dest = tableau[j] as readonly number[];
      const top = dest[dest.length - 1];
      if (j === i || top === undefined) continue;
      if (rankOf(top) === rankOf(head) + 1 && suitOf(top) === suitOf(head))
        return move("tt", i, j, run);
    }
  }
  return null;
};

const settleSpider = (first: GameState): { state: GameState; moves: Move[] } => {
  const moves: Move[] = [];
  let state = first;
  for (;;) {
    const m = joinMove(state);
    if (m === null) return { state, moves };
    const next = applyMove(state, m);
    if (next === null) return { state, moves };
    moves.push(m);
    state = next;
  }
};

export const successors = (state: GameState): Successor[] => {
  const out: Successor[] = [];
  const useSafe = state.options.variant !== "spider";
  for (const m of legalMoves(state, true)) {
    const next = applyMove(state, m);
    if (next === null) continue;
    if (!useSafe) {
      if (m.kind === "draw") {
        out.push({ moves: [m], state: next });
        continue;
      }
      const settled = settleSpider(next);
      out.push({ moves: [m, ...settled.moves], state: settled.state });
      continue;
    }
    const settled = applySafeMoves(next);
    out.push({ moves: [m, ...settled.moves], state: settled.state });
  }
  return out;
};

export const initialSafe = (state: GameState): Successor => {
  if (state.options.variant === "spider") {
    const settled = settleSpider(state);
    return { moves: settled.moves, state: settled.state };
  }
  const settled = applySafeMoves(state);
  return { moves: settled.moves, state: settled.state };
};
