import { BISHOP, KING, KNIGHT, PAWN, QUEEN, ROOK } from "@web-games/chess-core";
import { circlePath, closedOutline, type HalfOutline } from "./outline";
import type { PieceShape } from "./shapes";

/**
 * "Royale" piece set: a Staunton silhouette with Indo-Persian touches (ogee domes, lotus plinth,
 * pointed-arch merlons). Every piece is drawn on a 100 unit square with the base at y = 90, and is
 * built from a body (filled and outlined), accents (filled with the gold of the side) and detail
 * strokes. Silhouettes stay bold so each piece reads at 40 pixels.
 */
const half = (start: readonly [number, number], segments: HalfOutline["segments"]): string =>
  closedOutline({ start, segments });

/** Layered plinth shared by every piece except the knight. */
const PLINTH = [
  ["L", 74, 78],
  ["L", 78, 82],
  ["L", 78, 90],
  ["L", 50, 90],
] as const;

const LOTUS = "M30 82H70";

const PAWN_SHAPE: PieceShape = {
  body: [
    circlePath(50, 28, 11.5),
    half(
      [50, 40],
      [
        ["L", 57, 40],
        ["L", 60, 44],
        ["L", 57, 48],
        ["C", 57, 58, 66, 64, 68, 74],
        ["L", 70, 78],
        ...PLINTH.slice(1),
      ],
    ),
  ],
  accent: [circlePath(50, 28, 3.6)],
  detail: [LOTUS],
  dots: [],
};

const ROOK_SHAPE: PieceShape = {
  body: [
    half(
      [50, 16],
      [
        ["L", 55, 16],
        ["L", 58, 12],
        ["L", 61, 16],
        ["L", 64, 16],
        ["L", 67, 12],
        ["L", 70, 16],
        ["L", 74, 16],
        ["L", 74, 32],
        ["L", 68, 37],
        ["L", 68, 62],
        ["L", 74, 68],
        ["L", 74, 78],
        ["L", 78, 82],
        ["L", 78, 90],
        ["L", 50, 90],
      ],
    ),
  ],
  accent: ["M43 52V45C43 39 57 39 57 45V52Z"],
  detail: ["M32 37H68", LOTUS],
  dots: [],
};

const BISHOP_SHAPE: PieceShape = {
  body: [
    half(
      [50, 14],
      [
        ["C", 53, 20, 66, 26, 66, 38],
        ["C", 66, 46, 60, 49, 58, 53],
        ["L", 58, 55],
        ["L", 65, 57],
        ["L", 65, 62],
        ["L", 58, 63],
        ["C", 59, 69, 66, 72, 70, 78],
        ...PLINTH,
      ],
    ),
    circlePath(50, 10.5, 5),
  ],
  accent: [circlePath(50, 10.5, 2)],
  detail: ["M44 28L57 42", LOTUS],
  dots: [],
};

const QUEEN_SHAPE: PieceShape = {
  body: [
    circlePath(50, 9, 4.6),
    circlePath(64, 13, 4.2),
    circlePath(36, 13, 4.2),
    circlePath(77, 21, 4),
    circlePath(23, 21, 4),
    half(
      [50, 14],
      [
        ["L", 55, 30],
        ["L", 63, 17],
        ["L", 67, 34],
        ["L", 76, 24],
        ["L", 74, 44],
        ["C", 74, 50, 66, 52, 64, 57],
        ["L", 64, 59],
        ["L", 70, 61],
        ["L", 70, 66],
        ["L", 64, 67],
        ["C", 64, 72, 70, 74, 71, 78],
        ...PLINTH.slice(0),
      ],
    ),
  ],
  accent: ["M30 44H70L68 50H32Z"],
  detail: [LOTUS],
  dots: [],
};

const KING_SHAPE: PieceShape = {
  body: [
    "M46.5 2H53.5V7H58V13H53.5V19H46.5V13H42V7H46.5Z",
    half(
      [50, 19],
      [
        ["C", 54, 24, 70, 30, 70, 42],
        ["C", 70, 50, 63, 53, 60, 56],
        ["L", 60, 58],
        ["L", 67, 60],
        ["L", 67, 65],
        ["L", 60, 66],
        ["C", 61, 71, 68, 73, 71, 78],
        ...PLINTH,
      ],
    ),
  ],
  accent: ["M32 44H68L66 50H34Z", "M47 3.5H53V6H55.5V8H53V12H47V8H44.5V6H47Z"],
  detail: [LOTUS],
  dots: [],
};

const KNIGHT_SHAPE: PieceShape = {
  body: [
    "M24 90V82C24 70 31 63 39 57C32 57 26 54 23 49C21 45 22 41 26 37L33 29L33 16L40 21C45 16 53 14 59 17C74 21 82 38 80 58C79 68 76 76 76 82V90Z",
  ],
  accent: [circlePath(36, 31, 3), "M44 36C48 40 50 46 49 52L46 51C46 46 45 41 42 38Z"],
  detail: ["M52 22C64 26 72 42 70 62", "M50 32C58 38 62 48 60 60", "M30 82H70"],
  dots: [[24.5, 46, 1.6]],
};

export const ROYALE_SHAPES: Readonly<Record<number, PieceShape>> = {
  [PAWN]: PAWN_SHAPE,
  [KNIGHT]: KNIGHT_SHAPE,
  [BISHOP]: BISHOP_SHAPE,
  [ROOK]: ROOK_SHAPE,
  [QUEEN]: QUEEN_SHAPE,
  [KING]: KING_SHAPE,
};
