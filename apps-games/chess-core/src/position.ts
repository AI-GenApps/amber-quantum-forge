import { castleSquares } from "./castling";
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

const WHITE_RIGHTS = 3;
const BLACK_RIGHTS = 12;

const loseRookRights = (position: Position, from: number, to: number): void => {
  for (let index = 0; index < 4; index++) {
    const rook = position.rooks[index] ?? -1;
    if (rook === from || rook === to) position.castling &= ~(1 << index);
  }
};

const castle = (position: Position, move: Move, hash: number): number => {
  const us = position.turn;
  const { board } = position;
  const { kingFrom, kingTo, rookFrom, rookTo } = castleSquares(position, move, us);
  const king = makePiece(us, KING);
  const rook = makePiece(us, ROOK);
  board[kingFrom] = 0;
  board[rookFrom] = 0;
  board[kingTo] = king;
  board[rookTo] = rook;
  position.kings[us] = kingTo;
  position.castling &= us === WHITE ? ~WHITE_RIGHTS : ~BLACK_RIGHTS;
  return (
    hash ^
    pieceKey(king, kingFrom) ^
    pieceKey(king, kingTo) ^
    pieceKey(rook, rookFrom) ^
    pieceKey(rook, rookTo)
  );
};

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
  if (move.flags & MoveFlag.Castle) {
    hash = castle(position, move, hash);
  } else {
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
    if ((piece & 7) === KING) {
      position.kings[us] = to;
      position.castling &= us === WHITE ? ~WHITE_RIGHTS : ~BLACK_RIGHTS;
    }
    if (position.castling !== 0) loseRookRights(position, from, to);
  }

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
  if (move.flags & MoveFlag.Castle) {
    const { kingFrom, kingTo, rookFrom, rookTo } = castleSquares(position, move, us);
    board[kingTo] = 0;
    board[rookTo] = 0;
    board[kingFrom] = makePiece(us, KING);
    board[rookFrom] = makePiece(us, ROOK);
    position.kings[us] = kingFrom;
  } else {
    const placed = board[to] ?? 0;
    const piece = move.promotion ? makePiece(us, PAWN) : placed;
    board[from] = piece;
    board[to] = 0;
    if (move.flags & MoveFlag.EnPassant) {
      board[us === WHITE ? to - 8 : to + 8] = undo.captured;
    } else if (undo.captured !== 0) {
      board[to] = undo.captured;
    }
    if ((piece & 7) === KING) position.kings[us] = from;
  }
  position.castling = undo.castling;
  position.ep = undo.ep;
  position.halfmove = undo.halfmove;
  position.hash = undo.hash;
};
