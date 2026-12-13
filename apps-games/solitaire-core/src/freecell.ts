import {
  alternatingRunLength,
  buildsAlternating,
  KING,
  rankOf,
  stacksOnAlternating,
  suitOf,
} from "./cards";
import { move, replaceAt } from "./moves";
import { EMPTY_CELL, type GameState, type Move } from "./types";

const FOUNDATION_POINTS = 10;
const WIN_BONUS_BASE = 500;

const topOf = (pile: readonly number[]): number | undefined => pile[pile.length - 1];

export const freeCellCount = (state: GameState): number =>
  state.cells.filter((cell) => cell === EMPTY_CELL).length;

export const emptyColumnCount = (state: GameState): number =>
  state.tableau.filter((pile) => pile.length === 0).length;

export const supermoveCapacity = (state: GameState, destinationEmpty: boolean): number => {
  const empties = emptyColumnCount(state) - (destinationEmpty ? 1 : 0);
  return (freeCellCount(state) + 1) * 2 ** Math.max(0, empties);
};

export const freecellScore = (foundation: readonly number[], moves: number): number => {
  const cards = foundation.reduce((sum, rank) => sum + rank, 0);
  const bonus = cards === 52 ? Math.max(0, WIN_BONUS_BASE - moves) : 0;
  return cards * FOUNDATION_POINTS + bonus;
};

const foundationTarget = (state: GameState, card: number): boolean =>
  state.foundation[suitOf(card)] === rankOf(card) - 1;

const accepts = (dest: readonly number[], head: number): boolean => {
  const top = topOf(dest);
  return top === undefined || stacksOnAlternating(head, top);
};

const finish = (state: GameState, patch: Partial<GameState>): GameState => {
  const foundation = patch.foundation ?? state.foundation;
  const moves = state.moves + 1;
  return { ...state, ...patch, moves, score: freecellScore(foundation, moves) };
};

const raise = (foundation: readonly number[], suit: number): number[] =>
  replaceAt(foundation, suit, (foundation[suit] as number) + 1);

const dropTop = (state: GameState, from: number, count: number): number[][] =>
  replaceAt(
    state.tableau,
    from,
    (state.tableau[from] as readonly number[]).slice(0, -count),
  ) as number[][];

const tableauToTableau = (
  state: GameState,
  from: number,
  to: number,
  count: number,
): GameState | null => {
  const source = state.tableau[from];
  const dest = state.tableau[to];
  if (source === undefined || dest === undefined || from === to) return null;
  if (!Number.isInteger(count) || count < 1 || count > source.length) return null;
  const head = source[source.length - count] as number;
  if (!buildsAlternating(source, source.length - count) || !accepts(dest, head)) return null;
  if (count > supermoveCapacity(state, dest.length === 0)) return null;
  const tableau = dropTop(state, from, count);
  tableau[to] = [...dest, ...source.slice(source.length - count)];
  return finish(state, { tableau });
};

const tableauToCell = (state: GameState, from: number, to: number): GameState | null => {
  const source = state.tableau[from];
  if (source === undefined || source.length === 0 || state.cells[to] !== EMPTY_CELL) return null;
  return finish(state, {
    tableau: dropTop(state, from, 1),
    cells: replaceAt(state.cells, to, source[source.length - 1] as number),
  });
};

const cellToTableau = (state: GameState, from: number, to: number): GameState | null => {
  const card = state.cells[from];
  const dest = state.tableau[to];
  if (card === undefined || card === EMPTY_CELL || dest === undefined || !accepts(dest, card)) {
    return null;
  }
  return finish(state, {
    cells: replaceAt(state.cells, from, EMPTY_CELL),
    tableau: replaceAt(state.tableau, to, [...dest, card]),
  });
};

const tableauToFoundation = (state: GameState, from: number): GameState | null => {
  const source = state.tableau[from];
  const card = source === undefined ? undefined : topOf(source);
  if (card === undefined || !foundationTarget(state, card)) return null;
  return finish(state, {
    tableau: dropTop(state, from, 1),
    foundation: raise(state.foundation, suitOf(card)),
  });
};

const cellToFoundation = (state: GameState, from: number): GameState | null => {
  const card = state.cells[from];
  if (card === undefined || card === EMPTY_CELL || !foundationTarget(state, card)) return null;
  return finish(state, {
    cells: replaceAt(state.cells, from, EMPTY_CELL),
    foundation: raise(state.foundation, suitOf(card)),
  });
};

export const freecellApply = (state: GameState, m: Move): GameState | null => {
  switch (m.kind) {
    case "tt":
      return tableauToTableau(state, m.from, m.to, m.count);
    case "tc":
      return tableauToCell(state, m.from, m.to);
    case "ct":
      return cellToTableau(state, m.from, m.to);
    case "tf":
      return tableauToFoundation(state, m.from);
    case "cf":
      return cellToFoundation(state, m.from);
    default:
      return null;
  }
};

export const freecellMoves = (state: GameState, prune: boolean): Move[] => {
  const out: Move[] = [];
  const tableau = state.tableau;
  const firstEmpty = tableau.findIndex((pile) => pile.length === 0);
  const firstCell = state.cells.indexOf(EMPTY_CELL);
  state.cells.forEach((card, index) => {
    if (card !== EMPTY_CELL && foundationTarget(state, card)) out.push(move("cf", index));
  });
  tableau.forEach((pile, index) => {
    const top = topOf(pile);
    if (top !== undefined && foundationTarget(state, top)) out.push(move("tf", index));
  });
  for (let i = 0; i < tableau.length; i++) {
    const source = tableau[i] as readonly number[];
    const run = alternatingRunLength(source, 0);
    for (let count = 1; count <= run; count++) {
      const head = source[source.length - count] as number;
      for (let j = 0; j < tableau.length; j++) {
        const dest = tableau[j] as readonly number[];
        if (j === i || !accepts(dest, head)) continue;
        const empty = dest.length === 0;
        if (empty && prune && (j !== firstEmpty || count === source.length)) continue;
        if (count > supermoveCapacity(state, empty)) continue;
        out.push(move("tt", i, j, count));
      }
    }
  }
  state.cells.forEach((card, index) => {
    if (card === EMPTY_CELL) return;
    for (let j = 0; j < tableau.length; j++) {
      const dest = tableau[j] as readonly number[];
      if (prune && dest.length === 0 && j !== firstEmpty) continue;
      if (accepts(dest, card)) out.push(move("ct", index, j));
    }
  });
  for (let i = 0; i < tableau.length; i++) {
    if ((tableau[i] as readonly number[]).length === 0) continue;
    for (let c = 0; c < state.cells.length; c++) {
      if (state.cells[c] !== EMPTY_CELL) continue;
      if (prune && c !== firstCell) continue;
      out.push(move("tc", i, c));
    }
  }
  return out;
};

export const freecellWon = (state: GameState): boolean =>
  state.foundation.every((rank) => rank === KING);
