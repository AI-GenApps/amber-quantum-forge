import { rankOf, suitOf } from "./cards";
import { applyMove, isWon } from "./game";
import { move } from "./moves";
import { EMPTY_CELL, type GameState, type Move } from "./types";

const oppositeFloor = (state: GameState, suit: number): number => {
  const red = suit === 1 || suit === 2;
  const a = red ? 0 : 1;
  const b = red ? 3 : 2;
  return Math.min(state.foundation[a] as number, state.foundation[b] as number);
};

export const isSafeFoundationCard = (state: GameState, card: number): boolean => {
  const rank = rankOf(card);
  const suit = suitOf(card);
  if (state.foundation[suit] !== rank - 1) return false;
  return rank <= 2 || oppositeFloor(state, suit) >= rank - 1;
};

export const foundationMoves = (state: GameState, safeOnly: boolean): Move[] => {
  const out: Move[] = [];
  if (state.options.variant === "spider") return out;
  const ok = (card: number): boolean =>
    state.foundation[suitOf(card)] === rankOf(card) - 1 &&
    (!safeOnly || isSafeFoundationCard(state, card));
  const waste = state.waste[state.waste.length - 1];
  if (waste !== undefined && ok(waste)) out.push(move("wf"));
  state.cells.forEach((card, index) => {
    if (card !== EMPTY_CELL && ok(card)) out.push(move("cf", index));
  });
  state.tableau.forEach((pile, index) => {
    const top = pile[pile.length - 1];
    if (top !== undefined && ok(top)) out.push(move("tf", index));
  });
  return out;
};

export const nextAutoMove = (state: GameState): Move | null =>
  foundationMoves(state, true)[0] ?? null;

export const applySafeMoves = (state: GameState): { state: GameState; moves: Move[] } => {
  const moves: Move[] = [];
  let current = state;
  for (;;) {
    const next = nextAutoMove(current);
    if (next === null) return { state: current, moves };
    const applied = applyMove(current, next);
    if (applied === null) return { state: current, moves };
    moves.push(next);
    current = applied;
  }
};

export const autoCompleteMoves = (state: GameState): Move[] | null => {
  if (state.options.variant === "spider") return null;
  if (state.down.some((count) => count > 0) || state.stock.length > 0) return null;
  const moves: Move[] = [];
  let current = state;
  while (!isWon(current)) {
    const next = foundationMoves(current, false)[0];
    if (next === undefined) return null;
    const applied = applyMove(current, next);
    if (applied === null) return null;
    moves.push(next);
    current = applied;
  }
  return moves;
};

export const canAutoComplete = (state: GameState): boolean => {
  if (isWon(state)) return false;
  const moves = autoCompleteMoves(state);
  return moves !== null && moves.length > 0;
};
