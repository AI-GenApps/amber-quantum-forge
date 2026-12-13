import { type DecodeResult, decodeInts, encodeInts } from "@web-games/arcade-contract";
import { DIRECTION_COUNT, type Move } from "./types";

/** A game is a string of directions, one character per swipe. */
export const encodeMoves = (moves: readonly Move[]): string => encodeInts(moves);

export const decodeMoves = (encoded: string): DecodeResult<Move> => {
  const ints = decodeInts(encoded);
  if (ints === null || ints.some((move) => move >= DIRECTION_COUNT)) {
    return { ok: false, error: "not an encoded move list" };
  }
  return { ok: true, moves: ints };
};
