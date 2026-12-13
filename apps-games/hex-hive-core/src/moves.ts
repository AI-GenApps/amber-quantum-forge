import { type DecodeResult, decodeInts, encodeInts } from "@web-games/arcade-contract";
import { isDirection } from "./board";
import type { Move } from "./game";

/** One character per swipe (a direction 0..5 fits in five bits), so 20000 moves fit one string. */
export const encodeMoves = (moves: readonly Move[]): string => encodeInts(moves);

export const decodeMoves = (encoded: string): DecodeResult<Move> => {
  const ints = decodeInts(encoded);
  if (ints === null) return { ok: false, error: "not an encoded move list" };
  const moves: Move[] = [];
  for (const value of ints) {
    if (!isDirection(value)) return { ok: false, error: "a move is not a direction 0..5" };
    moves.push(value);
  }
  return { ok: true, moves };
};
