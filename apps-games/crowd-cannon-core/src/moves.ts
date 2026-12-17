import { type DecodeResult, decodeInts, encodeInts } from "@web-games/arcade-contract";
import { AIM_MAX, MAX_MOVES, MAX_SEGMENT_TICKS } from "./constants";
import type { Input } from "./types";

/**
 * A move is a segment of held input: `ticks` simulation ticks (1..31) with the same aim; the swap
 * and champion taps apply on the first tick of the segment. A recorded run is a list of segments,
 * so the move list is the compact per-tick input log.
 */
export interface Move {
  readonly ticks: number;
  readonly aimX: number;
  readonly swap: boolean;
  readonly fireChampion: boolean;
}

export const isMove = (value: unknown): value is Move => {
  if (typeof value !== "object" || value === null) return false;
  const m = value as Record<string, unknown>;
  return (
    Object.keys(m).length === 4 &&
    typeof m.ticks === "number" &&
    Number.isInteger(m.ticks) &&
    m.ticks >= 1 &&
    m.ticks <= MAX_SEGMENT_TICKS &&
    typeof m.aimX === "number" &&
    Number.isInteger(m.aimX) &&
    m.aimX >= 0 &&
    m.aimX <= AIM_MAX &&
    typeof m.swap === "boolean" &&
    typeof m.fireChampion === "boolean"
  );
};

/** The input of the `tick`-th tick (0-based) of a segment: the taps only count on its first tick. */
export const inputOf = (move: Move, tick: number): Input =>
  tick === 0
    ? { aimX: move.aimX, fireChampion: move.fireChampion, swap: move.swap }
    : { aimX: move.aimX, fireChampion: false, swap: false };

/** `(ticks - 1) | aimX << 5 | swap << 15 | fireChampion << 16`: 17 bits, at most 4 characters. */
export const packMove = (move: Move): number =>
  move.ticks - 1 + move.aimX * 32 + (move.swap ? 32768 : 0) + (move.fireChampion ? 65536 : 0);

export const unpackMove = (value: number): Move => ({
  ticks: (value % 32) + 1,
  aimX: Math.floor(value / 32) % 1024,
  swap: Math.floor(value / 32768) % 2 === 1,
  fireChampion: Math.floor(value / 65536) % 2 === 1,
});

/** A game is a string of packed segments. */
export const encodeMoves = (moves: readonly Move[]): string => encodeInts(moves.map(packMove));

export const decodeMoves = (encoded: string): DecodeResult<Move> => {
  const ints = decodeInts(encoded);
  if (ints === null) return { ok: false, error: "not an encoded move list" };
  if (ints.length > MAX_MOVES) return { ok: false, error: "too many moves" };
  // 17 bits, and the 5-bit tick field only goes up to 30 (31 ticks)
  if (ints.some((value) => value >= 131_072 || value % 32 === 31)) {
    return { ok: false, error: "a move is out of range" };
  }
  return { ok: true, moves: ints.map(unpackMove) };
};

/**
 * Turns a per-tick input log into moves: a new segment starts when the aim, the taps or 31 ticks
 * say so. Inputs are quantised to what a replay can hold (aim 0..1023).
 */
export const recordMoves = (inputs: readonly Input[]): Move[] => {
  const moves: Move[] = [];
  let run: { ticks: number; aimX: number; swap: boolean; fireChampion: boolean } | null = null;
  for (const input of inputs) {
    const swap = input.swap === true;
    const tap = swap || input.fireChampion;
    if (run !== null && !tap && run.ticks < MAX_SEGMENT_TICKS && run.aimX === input.aimX) {
      run.ticks += 1;
      continue;
    }
    if (run !== null) moves.push(run);
    run = { ticks: 1, aimX: input.aimX, swap, fireChampion: input.fireChampion };
  }
  if (run !== null) moves.push(run);
  return moves;
};
