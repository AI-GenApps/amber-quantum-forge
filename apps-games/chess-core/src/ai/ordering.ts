import { type Move, MoveFlag, type Position, packMove } from "../types";
import { MATERIAL } from "./pst";
import type { SearchState } from "./state";

export const moveScore = (
  state: SearchState,
  position: Position,
  move: Move,
  ttMove: number,
  ply: number,
): number => {
  const packed = packMove(move);
  if (packed === ttMove) return 10_000_000;
  if (move.flags & MoveFlag.Capture) {
    const victim = move.flags & MoveFlag.EnPassant ? 1 : (position.board[move.to] ?? 0) & 7;
    const attacker = (position.board[move.from] ?? 0) & 7;
    return 1_000_000 + (MATERIAL[victim] ?? 0) * 8 - attacker + (move.promotion ? 500 : 0);
  }
  if (move.promotion) return 900_000 + move.promotion;
  if (state.config.killers) {
    if (packed === state.killers[ply * 2]) return 800_000;
    if (packed === state.killers[ply * 2 + 1]) return 700_000;
  }
  if (state.config.history) {
    return state.history[position.turn * 4096 + move.from * 64 + move.to] ?? 0;
  }
  return 0;
};

export const scoreMoves = (
  state: SearchState,
  position: Position,
  moves: readonly Move[],
  ttMove: number,
  ply: number,
): number[] => moves.map((move) => moveScore(state, position, move, ttMove, ply));

export const pickBest = (moves: Move[], scores: number[], start: number): Move | undefined => {
  let best = start;
  for (let i = start + 1; i < moves.length; i++) {
    if ((scores[i] ?? 0) > (scores[best] ?? 0)) best = i;
  }
  if (best !== start) {
    const picked = moves[best];
    const displaced = moves[start];
    if (picked && displaced) {
      moves[best] = displaced;
      moves[start] = picked;
      const score = scores[best] ?? 0;
      scores[best] = scores[start] ?? 0;
      scores[start] = score;
    }
  }
  return moves[start];
};

export const recordCutoff = (
  state: SearchState,
  position: Position,
  move: Move,
  depth: number,
  ply: number,
): void => {
  if (move.flags & MoveFlag.Capture || move.promotion) return;
  const packed = packMove(move);
  if (state.config.killers && state.killers[ply * 2] !== packed) {
    state.killers[ply * 2 + 1] = state.killers[ply * 2] ?? 0;
    state.killers[ply * 2] = packed;
  }
  if (state.config.history) {
    const index = position.turn * 4096 + move.from * 64 + move.to;
    state.history[index] = Math.min(600_000, (state.history[index] ?? 0) + depth * depth);
  }
};
