import { newGame } from "./deal";
import { freecellApply, freecellMoves, freecellWon } from "./freecell";
import { klondikeApply, klondikeMoves, klondikeWon } from "./klondike";
import { spiderApply, spiderMoves, spiderWon } from "./spider";
import type { DealSpec, GameState, Move } from "./types";

export { newGame };

export const applyMove = (state: GameState, m: Move): GameState | null => {
  switch (state.options.variant) {
    case "klondike":
      return klondikeApply(state, m);
    case "spider":
      return spiderApply(state, m);
    default:
      return freecellApply(state, m);
  }
};

export const legalMoves = (state: GameState, prune = false): Move[] => {
  switch (state.options.variant) {
    case "klondike":
      return klondikeMoves(state, prune);
    case "spider":
      return spiderMoves(state, prune);
    default:
      return freecellMoves(state, prune);
  }
};

export const isLegal = (state: GameState, m: Move): boolean => applyMove(state, m) !== null;

export const isWon = (state: GameState): boolean => {
  switch (state.options.variant) {
    case "klondike":
      return klondikeWon(state);
    case "spider":
      return spiderWon(state);
    default:
      return freecellWon(state);
  }
};

export const startingState = (deal: DealSpec): GameState => newGame(deal);

export const faceUpCount = (state: GameState): number =>
  state.tableau.reduce((sum, pile, i) => sum + pile.length - (state.down[i] as number), 0);

export const hiddenCount = (state: GameState): number =>
  state.down.reduce((sum, count) => sum + count, 0);

export const cardCount = (state: GameState): number => {
  let total = state.stock.length + state.waste.length;
  for (const pile of state.tableau) total += pile.length;
  for (const cell of state.cells) if (cell >= 0) total += 1;
  if (state.options.variant === "spider") return total + state.foundation.length * 13;
  return total + state.foundation.reduce((sum, rank) => sum + rank, 0);
};

export const allCards = (state: GameState): number[] => {
  const cards: number[] = [...state.stock, ...state.waste];
  for (const pile of state.tableau) cards.push(...pile);
  for (const cell of state.cells) if (cell >= 0) cards.push(cell);
  return cards;
};

export const hasMeaningfulMove = (state: GameState): boolean =>
  legalMoves(state, true).some((m) => m.kind !== "draw" && m.kind !== "recycle" && m.kind !== "ft");

const stockCycleMoves = (state: GameState): boolean => {
  let current: GameState | null = state;
  const limit = (state.stock.length + state.waste.length) * 3 + 3;
  for (let i = 0; i < limit && current !== null; i++) {
    if (hasMeaningfulMove(current)) return true;
    const draw = legalMoves(current, true).find((m) => m.kind === "draw" || m.kind === "recycle");
    if (draw === undefined) return false;
    current = applyMove(current, draw);
  }
  return false;
};

export const isStuck = (state: GameState): boolean => {
  if (isWon(state)) return false;
  if (state.options.variant !== "klondike") return legalMoves(state, true).length === 0;
  return !stockCycleMoves(state);
};
