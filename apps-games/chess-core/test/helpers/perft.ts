import { legalMoves } from "../../src/movegen";
import { makeMove, unmakeMove } from "../../src/position";
import type { Position } from "../../src/types";

export const perft = (position: Position, depth: number): number => {
  const moves = legalMoves(position);
  if (depth === 1) return moves.length;
  let nodes = 0;
  for (const move of moves) {
    const undo = makeMove(position, move);
    nodes += perft(position, depth - 1);
    unmakeMove(position, move, undo);
  }
  return nodes;
};
