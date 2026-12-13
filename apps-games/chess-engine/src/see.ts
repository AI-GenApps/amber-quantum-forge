import type { Board } from "./board";
import {
  BISHOP_DIRS,
  F_EP,
  KING_OFFSETS,
  KNIGHT_OFFSETS,
  makePiece,
  PAWN,
  ROOK_DIRS,
  WHITE,
} from "./types";

export const SEE_VALUE = [0, 100, 320, 330, 500, 900, 20000] as const;

const gain = new Int32Array(40);
const removedSquares = new Int32Array(40);
const removedPieces = new Int32Array(40);

const leastAttacker = (b: Board, to: number, side: number): number => {
  const sq = b.sq;
  const back = side === WHITE ? -16 : 16;
  const pawn = makePiece(side, PAWN);
  let s = to + back - 1;
  if ((s & 0x88) === 0 && sq[s] === pawn) return s;
  s = to + back + 1;
  if ((s & 0x88) === 0 && sq[s] === pawn) return s;
  const knight = makePiece(side, 2);
  for (let i = 0; i < 8; i++) {
    s = to + (KNIGHT_OFFSETS[i] as number);
    if ((s & 0x88) === 0 && sq[s] === knight) return s;
  }
  const bishop = makePiece(side, 3);
  const rook = makePiece(side, 4);
  const queen = makePiece(side, 5);
  let queenSquare = -1;
  for (let i = 0; i < 4; i++) {
    const step = BISHOP_DIRS[i] as number;
    s = to + step;
    while ((s & 0x88) === 0) {
      const piece = sq[s] as number;
      if (piece !== 0) {
        if (piece === bishop) return s;
        if (piece === queen) queenSquare = s;
        break;
      }
      s += step;
    }
  }
  for (let i = 0; i < 4; i++) {
    const step = ROOK_DIRS[i] as number;
    s = to + step;
    while ((s & 0x88) === 0) {
      const piece = sq[s] as number;
      if (piece !== 0) {
        if (piece === rook) return s;
        if (piece === queen) queenSquare = s;
        break;
      }
      s += step;
    }
  }
  if (queenSquare >= 0) return queenSquare;
  const king = makePiece(side, 6);
  for (let i = 0; i < 8; i++) {
    s = to + (KING_OFFSETS[i] as number);
    if ((s & 0x88) === 0 && sq[s] === king) return s;
  }
  return -1;
};

// Static exchange evaluation of a capture: the material balance, in centipawns, for the side
// making the move if both sides keep recapturing on the target square with their cheapest piece.
export const see = (b: Board, move: number): number => {
  const from = move & 127;
  const to = (move >> 7) & 127;
  const sq = b.sq;
  const mover = sq[from] as number;
  const side = mover >> 3;
  const captured = move & F_EP ? PAWN : (sq[to] as number) & 7;
  let depth = 0;
  gain[0] = SEE_VALUE[captured] as number;
  let attackerValue = SEE_VALUE[mover & 7] as number;
  let removed = 0;
  removedSquares[removed] = from;
  removedPieces[removed++] = mover;
  sq[from] = 0;
  let stm = side ^ 1;
  for (;;) {
    depth++;
    gain[depth] = attackerValue - (gain[depth - 1] as number);
    if (Math.max(-(gain[depth - 1] as number), gain[depth] as number) < 0) break;
    const from2 = leastAttacker(b, to, stm);
    if (from2 < 0) break;
    const piece = sq[from2] as number;
    attackerValue = SEE_VALUE[piece & 7] as number;
    removedSquares[removed] = from2;
    removedPieces[removed++] = piece;
    sq[from2] = 0;
    stm ^= 1;
  }
  while (--removed >= 0) sq[removedSquares[removed] as number] = removedPieces[removed] as number;
  while (--depth > 0) {
    gain[depth - 1] = -Math.max(-(gain[depth - 1] as number), gain[depth] as number);
  }
  return gain[0] as number;
};
