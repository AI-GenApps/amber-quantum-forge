import { isCheck } from "../../src/attacks";
import { legalMoves } from "../../src/movegen";
import { makeMove, unmakeMove } from "../../src/position";
import type { Move, Position } from "../../src/types";

export const isMated = (position: Position): boolean =>
  isCheck(position) && legalMoves(position).length === 0;

export const matingMoves = (position: Position, plies: number): Move[] => {
  const found: Move[] = [];
  for (const move of legalMoves(position)) {
    const undo = makeMove(position, move);
    if (forcedMate(position, plies - 1)) found.push(move);
    unmakeMove(position, move, undo);
  }
  return found;
};

const forcedMate = (position: Position, movesLeft: number): boolean => {
  if (isMated(position)) return true;
  if (movesLeft <= 0) return false;
  const replies = legalMoves(position);
  if (replies.length === 0) return false;
  for (const reply of replies) {
    const undo = makeMove(position, reply);
    const mating = matingMoves(position, movesLeft).length > 0;
    unmakeMove(position, reply, undo);
    if (!mating) return false;
  }
  return true;
};

export const hasMateWithin = (position: Position, moves: number): boolean =>
  matingMoves(position, moves).length > 0;
