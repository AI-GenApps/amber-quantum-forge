import type { Board } from "./board";
import {
  BISHOP,
  BISHOP_DIRS,
  F_CAPTURE,
  F_CASTLE,
  F_DOUBLE,
  F_EP,
  KING,
  KING_OFFSETS,
  KNIGHT,
  KNIGHT_OFFSETS,
  makeMove,
  makePiece,
  PAWN,
  QUEEN,
  ROOK,
  ROOK_DIRS,
  WHITE,
} from "./types";

const PROMOTIONS = [QUEEN, ROOK, BISHOP, KNIGHT] as const;

const pushPawn = (
  list: Int32Array,
  n: number,
  from: number,
  to: number,
  flags: number,
  queenOnly: boolean,
): number => {
  if ((to & 0x70) !== 0 && (to & 0x70) !== 0x70) {
    list[n] = makeMove(from, to, 0, flags);
    return n + 1;
  }
  const count = queenOnly ? 1 : 4;
  for (let i = 0; i < count; i++) list[n++] = makeMove(from, to, PROMOTIONS[i] as number, flags);
  return n;
};

const genPawns = (b: Board, list: Int32Array, start: number, captures: boolean): number => {
  const us = b.turn;
  const sq = b.sq;
  const pawn = makePiece(us, PAWN);
  const count = b.pcnt[pawn] as number;
  const forward = us === WHITE ? 16 : -16;
  const startRank = us === WHITE ? 1 : 6;
  const lastRank = us === WHITE ? 6 : 1;
  let n = start;
  for (let i = 0; i < count; i++) {
    const from = b.plist[(pawn << 4) + i] as number;
    const rank = from >> 4;
    const one = from + forward;
    if (sq[one] === 0) {
      if (rank === lastRank) {
        n = pushPawn(list, n, from, one, 0, captures);
      } else if (!captures) {
        list[n++] = makeMove(from, one, 0, 0);
        if (rank === startRank && sq[one + forward] === 0) {
          list[n++] = makeMove(from, one + forward, 0, F_DOUBLE);
        }
      }
    }
    for (let side = 0; side < 2; side++) {
      const to = from + forward + (side === 0 ? -1 : 1);
      if ((to & 0x88) !== 0) continue;
      const occupant = sq[to] as number;
      if (occupant !== 0) {
        if (occupant >> 3 !== us) {
          n = pushPawn(list, n, from, to, F_CAPTURE, captures);
        }
      } else if (to === b.ep) {
        list[n++] = makeMove(from, to, 0, F_CAPTURE | F_EP);
      }
    }
  }
  return n;
};

const genSteps = (
  b: Board,
  list: Int32Array,
  start: number,
  piece: number,
  offsets: readonly number[],
  captures: boolean,
): number => {
  const us = b.turn;
  const sq = b.sq;
  const count = b.pcnt[piece] as number;
  let n = start;
  for (let i = 0; i < count; i++) {
    const from = b.plist[(piece << 4) + i] as number;
    for (let k = 0; k < 8; k++) {
      const to = from + (offsets[k] as number);
      if ((to & 0x88) !== 0) continue;
      const occupant = sq[to] as number;
      if (occupant === 0) {
        if (!captures) list[n++] = makeMove(from, to, 0, 0);
      } else if (occupant >> 3 !== us) {
        list[n++] = makeMove(from, to, 0, F_CAPTURE);
      }
    }
  }
  return n;
};

const genSliders = (
  b: Board,
  list: Int32Array,
  start: number,
  piece: number,
  dirs: readonly number[],
  captures: boolean,
): number => {
  const us = b.turn;
  const sq = b.sq;
  const count = b.pcnt[piece] as number;
  let n = start;
  for (let i = 0; i < count; i++) {
    const from = b.plist[(piece << 4) + i] as number;
    for (let d = 0; d < dirs.length; d++) {
      const step = dirs[d] as number;
      let to = from + step;
      while ((to & 0x88) === 0) {
        const occupant = sq[to] as number;
        if (occupant === 0) {
          if (!captures) list[n++] = makeMove(from, to, 0, 0);
        } else {
          if (occupant >> 3 !== us) list[n++] = makeMove(from, to, 0, F_CAPTURE);
          break;
        }
        to += step;
      }
    }
  }
  return n;
};

const genCastling = (b: Board, list: Int32Array, start: number): number => {
  const us = b.turn;
  if (!(b.castling & (3 << (us * 2)))) return start;
  const enemy = us ^ 1;
  const kingFrom = b.kingSquare(us);
  if (b.isAttacked(kingFrom, enemy)) return start;
  const base = us === WHITE ? 0 : 0x70;
  const ownRook = makePiece(us, ROOK);
  let n = start;
  for (let side = 0; side < 2; side++) {
    const kingSide = side === 0;
    const index = us * 2 + (kingSide ? 0 : 1);
    if (!(b.castling & (1 << index))) continue;
    const rookFrom = b.rookStart[index] as number;
    if (rookFrom < 0 || b.sq[rookFrom] !== ownRook) continue;
    const kingTo = base + (kingSide ? 6 : 2);
    const rookTo = base + (kingSide ? 5 : 3);
    const low = Math.min(kingFrom, kingTo, rookFrom, rookTo);
    const high = Math.max(kingFrom, kingTo, rookFrom, rookTo);
    let clear = true;
    for (let s = low; s <= high; s++) {
      if (s !== kingFrom && s !== rookFrom && b.sq[s] !== 0) {
        clear = false;
        break;
      }
    }
    if (!clear) continue;
    const step = kingTo > kingFrom ? 1 : -1;
    let safe = true;
    for (let s = kingFrom; s !== kingTo; ) {
      s += step;
      if (b.isAttacked(s, enemy)) {
        safe = false;
        break;
      }
    }
    if (safe) list[n++] = makeMove(kingFrom, rookFrom, 0, F_CASTLE);
  }
  return n;
};

// Pseudo-legal moves (the caller verifies legality through Board.make) written into list[start..].
export const generate = (b: Board, list: Int32Array, start: number): number => {
  const us = b.turn;
  let n = genPawns(b, list, start, false);
  n = genSteps(b, list, n, makePiece(us, KNIGHT), KNIGHT_OFFSETS, false);
  n = genSliders(b, list, n, makePiece(us, BISHOP), BISHOP_DIRS, false);
  n = genSliders(b, list, n, makePiece(us, ROOK), ROOK_DIRS, false);
  n = genSliders(b, list, n, makePiece(us, QUEEN), KING_OFFSETS, false);
  n = genSteps(b, list, n, makePiece(us, KING), KING_OFFSETS, false);
  return genCastling(b, list, n);
};

// Captures plus queen promotions, for the quiescence search.
export const generateCaptures = (b: Board, list: Int32Array, start: number): number => {
  const us = b.turn;
  let n = genPawns(b, list, start, true);
  n = genSteps(b, list, n, makePiece(us, KNIGHT), KNIGHT_OFFSETS, true);
  n = genSliders(b, list, n, makePiece(us, BISHOP), BISHOP_DIRS, true);
  n = genSliders(b, list, n, makePiece(us, ROOK), ROOK_DIRS, true);
  n = genSliders(b, list, n, makePiece(us, QUEEN), KING_OFFSETS, true);
  return genSteps(b, list, n, makePiece(us, KING), KING_OFFSETS, true);
};
