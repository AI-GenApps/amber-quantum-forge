import { isCheck } from "../attacks";
import { legalCaptures, legalMoves } from "../movegen";
import { makeMove, unmakeMove } from "../position";
import { type Color, type Move, MoveFlag, type Position } from "../types";

export const PIECE_VALUES: readonly number[] = [0, 100, 320, 330, 500, 900, 0];

export const MATE_SCORE = 100000;
const QUIESCENCE_PLIES = 10;

export const balance = (board: Uint8Array, solver: Color): number => {
  let total = 0;
  for (let square = 0; square < 64; square++) {
    const piece = board[square] ?? 0;
    if (piece === 0) continue;
    const value = PIECE_VALUES[piece & 7] ?? 0;
    total += piece >> 3 === solver ? value : -value;
  }
  return total;
};

const capturing = (flags: number, promotion: number): boolean =>
  (flags & (MoveFlag.Capture | MoveFlag.EnPassant)) !== 0 || promotion !== 0;

export const promotionBonus = (move: Move, mover: Color, solver: Color): number => {
  if (move.promotion === 0) return 0;
  const value = (PIECE_VALUES[move.promotion] ?? 0) - PIECE_VALUES[1]!;
  return mover === solver ? value : -value;
};

const settle = (
  position: Position,
  solver: Color,
  plies: number,
  tick: () => void,
  adjust: number,
): number => {
  const stand = balance(position.board, solver) - adjust;
  const check = isCheck(position);
  const maximizing = position.turn === solver;
  const moves = check ? legalMoves(position) : legalCaptures(position);
  if (check && moves.length === 0) return maximizing ? -MATE_SCORE : MATE_SCORE;
  if (plies === 0) return stand;
  let best = check ? (maximizing ? -MATE_SCORE : MATE_SCORE) : stand;
  for (const move of moves) {
    tick();
    const bonus = promotionBonus(move, position.turn, solver);
    const undo = makeMove(position, move);
    const value = capturing(move.flags, move.promotion)
      ? settle(position, solver, plies - 1, tick, adjust + bonus)
      : balance(position.board, solver) - adjust - bonus;
    unmakeMove(position, move, undo);
    if (maximizing ? value > best : value < best) best = value;
  }
  return best;
};

export const settledBalance = (
  position: Position,
  solver: Color,
  tick: () => void,
  adjust: number,
): number => settle(position, solver, QUIESCENCE_PLIES, tick, adjust);
