import { type DecodeResult, decodeInts, encodeInts } from "@web-games/arcade-contract";
import { COLS } from "./constants";
import type { Move } from "./types";

/** One character per drop (the column), so even a 20 000 move game stays within the 20 KB cap. */
export const encodeMoves = (moves: readonly Move[]): string => encodeInts(moves);

export const decodeMoves = (encoded: string): DecodeResult<Move> => {
  const ints = decodeInts(encoded);
  if (ints === null) return { ok: false, error: "not an encoded move list" };
  if (ints.some((column) => column >= COLS)) return { ok: false, error: "column out of range" };
  return { ok: true, moves: ints };
};
