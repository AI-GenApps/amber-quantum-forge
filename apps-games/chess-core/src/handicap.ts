import { START_FEN } from "./fen";
import { BLACK, type Color, WHITE } from "./types";

export type HandicapPreset = "noEdgePawns" | "noRooks" | "noQueen" | "noBishopsAndRooks";
export type HandicapSide = Color | "both";

export const HANDICAP_PRESETS: readonly HandicapPreset[] = [
  "noEdgePawns",
  "noRooks",
  "noQueen",
  "noBishopsAndRooks",
];

const BACK = "RNBQKBNR";

const startPiece = (square: number): string => {
  const rank = square >> 3;
  const file = square & 7;
  if (rank === 0) return BACK.charAt(file);
  if (rank === 1) return "P";
  if (rank === 6) return "p";
  if (rank === 7) return BACK.charAt(file).toLowerCase();
  return "";
};

export const isHandicapRemovable = (square: number): boolean => {
  const piece = startPiece(square);
  return piece !== "" && piece.toUpperCase() !== "K";
};

const PRESET_FILES: Readonly<
  Record<HandicapPreset, { back: readonly number[]; pawns: readonly number[] }>
> = {
  noEdgePawns: { back: [], pawns: [0, 7] },
  noRooks: { back: [0, 7], pawns: [] },
  noQueen: { back: [3], pawns: [] },
  noBishopsAndRooks: { back: [0, 2, 5, 7], pawns: [] },
};

const sides = (side: HandicapSide): readonly Color[] => (side === "both" ? [WHITE, BLACK] : [side]);

export const handicapPresetSquares = (preset: HandicapPreset, side: HandicapSide): number[] => {
  const { back, pawns } = PRESET_FILES[preset];
  const squares: number[] = [];
  for (const color of sides(side)) {
    const backRank = color === WHITE ? 0 : 7;
    const pawnRank = color === WHITE ? 1 : 6;
    for (const file of back) squares.push(backRank * 8 + file);
    for (const file of pawns) squares.push(pawnRank * 8 + file);
  }
  return squares.sort((a, b) => a - b);
};

export const buildHandicapFen = (removed: Iterable<number>): string => {
  const gone = new Set<number>();
  for (const square of removed) {
    if (Number.isInteger(square) && square >= 0 && square < 64 && isHandicapRemovable(square)) {
      gone.add(square);
    }
  }
  if (gone.size === 0) return START_FEN;
  const rows: string[] = [];
  for (let rank = 7; rank >= 0; rank--) {
    let row = "";
    let empty = 0;
    for (let file = 0; file < 8; file++) {
      const square = rank * 8 + file;
      const piece = gone.has(square) ? "" : startPiece(square);
      if (piece === "") {
        empty++;
        continue;
      }
      if (empty > 0) row += String(empty);
      empty = 0;
      row += piece;
    }
    rows.push(empty > 0 ? row + String(empty) : row);
  }
  const rights =
    (gone.has(7) ? "" : "K") +
    (gone.has(0) ? "" : "Q") +
    (gone.has(63) ? "" : "k") +
    (gone.has(56) ? "" : "q");
  return `${rows.join("/")} w ${rights || "-"} - 0 1`;
};

export const handicapPresetFen = (preset: HandicapPreset, side: HandicapSide): string =>
  buildHandicapFen(handicapPresetSquares(preset, side));
