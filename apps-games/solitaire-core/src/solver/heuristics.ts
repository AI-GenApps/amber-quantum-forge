import { isRed, rankOf, suitOf } from "../cards";
import { emptyColumnCount, freeCellCount } from "../freecell";
import type { GameState } from "../types";

const foundationTotal = (state: GameState): number =>
  state.foundation.reduce((sum, rank) => sum + rank, 0);

export const klondikeEval = (state: GameState): number => {
  let hidden = 0;
  for (const count of state.down) hidden += count;
  let empties = 0;
  for (const pile of state.tableau) if (pile.length === 0) empties++;
  return foundationTotal(state) * 12 - hidden * 50 + empties * 8;
};

const positionOf = (state: GameState): Map<number, number> => {
  const where = new Map<number, number>();
  state.tableau.forEach((pile, index) => {
    pile.forEach((card, depth) => {
      where.set(card, index * 100 + (pile.length - 1 - depth));
    });
  });
  return where;
};

export const freecellHeuristic = (state: GameState): number => {
  const remaining = 52 - foundationTotal(state);
  let h = remaining * 6;
  const where = positionOf(state);
  for (let suit = 0; suit < 4; suit++) {
    const next = (state.foundation[suit] as number) + 1;
    if (next > 13) continue;
    const found = where.get(suit * 13 + next - 1);
    if (found !== undefined) h += (found % 100) * 4;
  }
  for (const pile of state.tableau) {
    for (let i = 0; i + 1 < pile.length; i++) {
      const below = pile[i] as number;
      const above = pile[i + 1] as number;
      const ok = rankOf(below) === rankOf(above) + 1 && isRed(below) !== isRed(above);
      if (!ok) h += 3;
      if (rankOf(below) < rankOf(above)) h += 2;
    }
  }
  h += (4 - freeCellCount(state)) * 5;
  h -= emptyColumnCount(state) * 6;
  return h;
};

export const spiderHeuristic = (state: GameState): number => {
  let hidden = 0;
  for (const count of state.down) hidden += count;
  const done = state.foundation.length;
  let h = hidden * 30 + (8 - done) * 26 + state.stock.length * 5;
  let empties = 0;
  for (let p = 0; p < state.tableau.length; p++) {
    const pile = state.tableau[p] as readonly number[];
    if (pile.length === 0) empties++;
    for (let i = state.down[p] as number; i + 1 < pile.length; i++) {
      const below = pile[i] as number;
      const above = pile[i + 1] as number;
      if (rankOf(below) !== rankOf(above) + 1) h += 6;
      else if (suitOf(below) !== suitOf(above)) h += 3;
    }
  }
  return state.stock.length > 0 ? h : h - empties * 12;
};
