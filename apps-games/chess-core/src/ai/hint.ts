import { isCheck } from "../attacks";
import { legalMoves } from "../movegen";
import { makeMove, unmakeMove } from "../position";
import { mulberry32 } from "../rng";
import { toSan } from "../san";
import { clonePosition, KING, type Move, MoveFlag, type Position } from "../types";
import { getPersona } from "./personas";
import { search } from "./search";
import { MATE_BOUND } from "./state";

export interface Hint {
  readonly move: Move;
  readonly san: string;
  readonly reason: string;
  readonly score: number;
}

const NAMES = ["", "pawn", "knight", "bishop", "rook", "queen", "king"];

const describe = (position: Position, move: Move, score: number): string => {
  const mover = (position.board[move.from] ?? 0) & 7;
  const victim = move.flags & MoveFlag.EnPassant ? 1 : (position.board[move.to] ?? 0) & 7;
  const wasInCheck = isCheck(position);
  const undo = makeMove(position, move);
  const givesCheck = isCheck(position);
  const mates = givesCheck && legalMoves(position).length === 0;
  unmakeMove(position, move, undo);
  if (mates) return "Checkmates the king.";
  if (score > MATE_BOUND) return "Starts a forced checkmate.";
  if (move.promotion) return `Promotes the pawn to a ${NAMES[move.promotion]}.`;
  if (move.flags & MoveFlag.Castle) return "Castles to tuck the king away safely.";
  if (victim !== 0) return `Captures the ${NAMES[victim]}.`;
  if (givesCheck) return "Gives check.";
  if (wasInCheck) return mover === KING ? "Moves the king out of check." : "Gets out of check.";
  if ((mover === 2 || mover === 3) && move.from < 8) return `Develops the ${NAMES[mover]}.`;
  if (mover === 2 || mover === 3) return `Puts the ${NAMES[mover]} on a better square.`;
  return `Improves the ${NAMES[mover]}.`;
};

export const hintMove = (position: Position, seed = 1): Hint | null => {
  const work = clonePosition(position);
  const moves = legalMoves(work);
  if (moves.length === 0) return null;
  const candidate = getPersona("ingrid");
  const result = search(work, moves, { ...candidate, margin: 0 }, mulberry32(seed));
  let best = result.scores[0];
  for (const entry of result.scores)
    if (best === undefined || entry.score > best.score) best = entry;
  if (!best) return null;
  return {
    move: best.move,
    san: toSan(work, best.move),
    reason: describe(work, best.move, best.score),
    score: best.score,
  };
};
