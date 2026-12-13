import {
  BLACK,
  buildHandicapFen,
  CHESS960_COUNT,
  type Color,
  chess960Fen,
  HANDICAP_PRESETS,
  type HandicapPreset,
  handicapPresetSquares,
  isHandicapRemovable,
  mulberry32,
  nextInt,
  START_FEN,
  squareName,
  WHITE,
} from "@web-games/chess-core";
import type { HandicapRemoved, StartMode } from "../../save/config-types";

export { HANDICAP_PRESETS };

/** The squares taken off the standard start, both sides together. */
export type RemovedSquares = ReadonlySet<number>;

export const EMPTY_REMOVED: RemovedSquares = new Set<number>();

const sorted = (squares: Iterable<number>): number[] => [...squares].sort((a, b) => a - b);

/** A preset is on for a side when every square it clears for that side is gone. */
export const presetActive = (
  removed: RemovedSquares,
  preset: HandicapPreset,
  color: Color,
): boolean => handicapPresetSquares(preset, color).every((square) => removed.has(square));

/** Switching a preset on clears its squares; switching it off puts those pieces back. */
export const togglePreset = (
  removed: RemovedSquares,
  preset: HandicapPreset,
  color: Color,
): RemovedSquares => {
  const next = new Set(removed);
  const on = presetActive(removed, preset, color);
  for (const square of handicapPresetSquares(preset, color)) {
    if (on) next.delete(square);
    else next.add(square);
  }
  return next;
};

/** Tap a piece to take it off, tap its empty square to restore it. Kings stay. */
export const toggleSquare = (removed: RemovedSquares, square: number): RemovedSquares => {
  if (!isHandicapRemovable(square)) return removed;
  const next = new Set(removed);
  if (next.has(square)) next.delete(square);
  else next.add(square);
  return next;
};

export const removedCount = (removed: RemovedSquares, color: Color): number =>
  [...removed].filter((square) => (color === WHITE ? square < 16 : square >= 48)).length;

export const handicapOf = (removed: RemovedSquares): HandicapRemoved => ({
  white: sorted(removed)
    .filter((square) => square < 16)
    .map(squareName),
  black: sorted(removed)
    .filter((square) => square >= 48)
    .map(squareName),
});

export const startFenOf = (
  mode: StartMode,
  removed: RemovedSquares,
  chess960Id: number,
): string => {
  if (mode === "handicap") return buildHandicapFen(removed);
  if (mode === "chess960") return chess960Fen(chess960Id);
  return START_FEN;
};

/** A fresh Chess960 number, never the one on screen. */
export const shuffledId = (current: number, seed: number): number => {
  const rng = mulberry32(seed >>> 0);
  const pick = nextInt(rng, CHESS960_COUNT - 1);
  return pick >= current ? pick + 1 : pick;
};

export const sideOf = (index: 0 | 1): Color => (index === 0 ? WHITE : BLACK);
