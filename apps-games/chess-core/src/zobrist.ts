import { mulberry32 } from "./rng";
import { BLACK, type Position } from "./types";

const ZOBRIST_SEED = 0x5eed1234;

const keyStream = mulberry32(ZOBRIST_SEED);
const nextKey = (): number => Math.floor(keyStream() * 4294967296) | 0;

const makeKeys = (count: number): Int32Array => {
  const keys = new Int32Array(count);
  for (let i = 0; i < count; i++) keys[i] = nextKey();
  return keys;
};

export const PIECE_KEYS = makeKeys(16 * 64);
export const CASTLING_KEYS = makeKeys(16);
export const EP_KEYS = makeKeys(8);
export const SIDE_KEY = nextKey();

export const pieceKey = (piece: number, square: number): number =>
  PIECE_KEYS[piece * 64 + square] ?? 0;

export const computeHash = (position: Position): number => {
  let hash = 0;
  for (let square = 0; square < 64; square++) {
    const piece = position.board[square] ?? 0;
    if (piece !== 0) hash ^= pieceKey(piece, square);
  }
  if (position.turn === BLACK) hash ^= SIDE_KEY;
  hash ^= CASTLING_KEYS[position.castling] ?? 0;
  if (position.ep >= 0) hash ^= EP_KEYS[position.ep & 7] ?? 0;
  return hash | 0;
};
