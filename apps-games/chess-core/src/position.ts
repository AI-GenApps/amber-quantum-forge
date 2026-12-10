import {
  BLACK,
  KING,
  type Move,
  MoveFlag,
  makePiece,
  PAWN,
  type Position,
  ROOK,
  WHITE,
} from "./types";
import { CASTLING_KEYS, EP_KEYS, pieceKey, SIDE_KEY } from "./zobrist";

export interface Undo {
  readonly captured: number;
  readonly castling: number;
  readonly ep: number;
  readonly halfmove: number;
  readonly hash: number;
}

const buildCastleMask = (): Uint8Array => {
  const mask = new Uint8Array(64).fill(15);
  mask[0] = 15 & ~2;
  mask[4] = 15 & ~3;
  mask[7] = 15 & ~1;
  mask[56] = 15 & ~8;
  mask[60] = 15 & ~12;
  mask[63] = 15 & ~4;
  return mask;
};

const CASTLE_MASK = buildCastleMask();

export const makeMove = (position: Position, move: Move): Undo => {
  const { board } = position;
  const us = position.turn;
  const { from, to } = move;
  const piece = board[from] ?? 0;
  const previous = {
    castling: position.castling,
    ep: position.ep,
    halfmove: position.halfmove,
    hash: position.hash,
  };
  let hash = position.hash ^ SIDE_KEY ^ (CASTLING_KEYS[position.castling] ?? 0);
  if (position.ep >= 0) hash ^= EP_KEYS[position.ep & 7] ?? 0;

  let captured = 0;
  if (move.flags & MoveFlag.EnPassant) {
    const captureSquare = us === WHITE ? to - 8 : to + 8;
    captured = board[captureSquare] ?? 0;
    board[captureSquare] = 0;
    hash ^= pieceKey(captured, captureSquare);
  } else {
    captured = board[to] ?? 0;
    if (captured !== 0) hash ^= pieceKey(captured, to);
  }

  const placed = move.promotion ? makePiece(us, move.promotion) : piece;
  hash ^= pieceKey(piece, from) ^ pieceKey(placed, to);
  board[from] = 0;
  board[to] = placed;

  if (move.flags & MoveFlag.Castle) {
    const rook = makePiece(us, ROOK);
    const rookFrom = to > from ? to + 1 : to - 2;
    const rookTo = to > from ? to - 1 : to + 1;
    board[rookFrom] = 0;
    board[rookTo] = rook;
    hash ^= pieceKey(rook, rookFrom) ^ pieceKey(rook, rookTo);
  }

  if ((piece & 7) === KING) position.kings[us] = to;
  position.castling &= (CASTLE_MASK[from] ?? 15) & (CASTLE_MASK[to] ?? 15);
  position.ep = move.flags & MoveFlag.DoublePush ? (from + to) >> 1 : -1;
  position.halfmove = (piece & 7) === PAWN || captured !== 0 ? 0 : position.halfmove + 1;
  if (us === BLACK) position.fullmove++;
  position.turn = us === WHITE ? BLACK : WHITE;
  hash ^= CASTLING_KEYS[position.castling] ?? 0;
  if (position.ep >= 0) hash ^= EP_KEYS[position.ep & 7] ?? 0;
  position.hash = hash | 0;
  return { captured, ...previous };
};

export const unmakeMove = (position: Position, move: Move, undo: Undo): void => {
  const { board } = position;
  const us = position.turn === WHITE ? BLACK : WHITE;
  const { from, to } = move;
  if (us === BLACK) position.fullmove--;
  position.turn = us;
  const placed = board[to] ?? 0;
  const piece = move.promotion ? makePiece(us, PAWN) : placed;
  board[from] = piece;
  board[to] = 0;
  if (move.flags & MoveFlag.EnPassant) {
    board[us === WHITE ? to - 8 : to + 8] = undo.captured;
  } else if (undo.captured !== 0) {
    board[to] = undo.captured;
  }
  if (move.flags & MoveFlag.Castle) {
    const rook = makePiece(us, ROOK);
    const rookFrom = to > from ? to + 1 : to - 2;
    const rookTo = to > from ? to - 1 : to + 1;
    board[rookTo] = 0;
    board[rookFrom] = rook;
  }
  if ((piece & 7) === KING) position.kings[us] = from;
  position.castling = undo.castling;
  position.ep = undo.ep;
  position.halfmove = undo.halfmove;
  position.hash = undo.hash;
};
