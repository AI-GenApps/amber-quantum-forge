import { BISHOP, KING, KNIGHT, PAWN, QUEEN, ROOK } from "@web-games/chess-core";
import { circlePath, closedOutline, type HalfOutline } from "./outline";

export interface PieceShape {
  readonly body: readonly string[];
  /** Filled with the accent colour of the side (gold on the royale set). */
  readonly accent?: readonly string[];
  readonly detail: readonly string[];
  readonly dots: ReadonlyArray<readonly [number, number, number]>;
}

const BASE_TAIL = [
  ["L", 76, 80],
  ["L", 76, 90],
  ["L", 50, 90],
] as const;

const half = (start: readonly [number, number], segments: HalfOutline["segments"]): string =>
  closedOutline({ start, segments });

const PAWN_SHAPE: PieceShape = {
  body: [
    half(
      [50, 14],
      [
        ["C", 57.5, 14, 63.5, 20, 63.5, 27.5],
        ["C", 63.5, 32.5, 61, 36, 57, 38.5],
        ["L", 57, 41],
        ["L", 66, 42],
        ["L", 66, 47],
        ["L", 58, 48.5],
        ["C", 58, 60, 68, 68, 70, 80],
        ...BASE_TAIL,
      ],
    ),
  ],
  detail: ["M34 80H66"],
  dots: [],
};

const ROOK_SHAPE: PieceShape = {
  body: [
    half(
      [50, 16],
      [
        ["L", 57, 16],
        ["L", 57, 23],
        ["L", 63, 23],
        ["L", 63, 16],
        ["L", 75, 16],
        ["L", 75, 30],
        ["L", 67, 35],
        ["L", 67, 64],
        ["L", 74, 69],
        ["L", 74, 80],
        ["L", 78, 80],
        ["L", 78, 90],
        ["L", 50, 90],
      ],
    ),
  ],
  detail: ["M33 35H67", "M26 69H74", "M26 80H74"],
  dots: [],
};

const BISHOP_SHAPE: PieceShape = {
  body: [
    circlePath(50, 13, 5.5),
    half(
      [50, 18],
      [
        ["C", 58, 22, 66, 31, 66, 40],
        ["C", 66, 47, 61, 51, 58, 54],
        ["L", 58, 56],
        ["L", 66, 58],
        ["L", 66, 63],
        ["L", 58, 64],
        ["C", 59, 70, 68, 74, 70, 80],
        ...BASE_TAIL,
      ],
    ),
  ],
  detail: ["M46 27L56 38", "M34 80H66"],
  dots: [],
};

const QUEEN_SHAPE: PieceShape = {
  body: [
    circlePath(50, 10.5, 4.6),
    circlePath(61, 15.5, 4.2),
    circlePath(39, 15.5, 4.2),
    circlePath(72.5, 22, 4),
    circlePath(27.5, 22, 4),
    half(
      [50, 14],
      [
        ["L", 55, 33],
        ["L", 61, 19],
        ["L", 66, 35],
        ["L", 72.5, 25],
        ["L", 74, 42],
        ["C", 74, 50, 66, 52, 64, 58],
        ["L", 64, 60],
        ["L", 70, 63],
        ["L", 70, 68],
        ["L", 63, 68],
        ["C", 63, 74, 70, 76, 72, 80],
        ...BASE_TAIL,
      ],
    ),
  ],
  detail: ["M30 42H70", "M32 80H68"],
  dots: [],
};

const KING_SHAPE: PieceShape = {
  body: [
    "M46.5 3H53.5V8.5H59V15.5H53.5V21H46.5V15.5H41V8.5H46.5Z",
    half(
      [50, 20],
      [
        ["C", 60, 20, 69, 27, 69, 37],
        ["C", 69, 44, 63, 48, 59, 52],
        ["L", 59, 56],
        ["L", 67, 58],
        ["L", 67, 63],
        ["L", 59, 64],
        ["C", 60, 70, 68, 74, 70, 80],
        ...BASE_TAIL,
      ],
    ),
  ],
  detail: ["M33 38H67", "M34 80H66"],
  dots: [],
};

const KNIGHT_SHAPE: PieceShape = {
  body: [
    "M22 90L22 80L31 80C31 72 33 66 38 60C32 60 26 57 22 52L20 46C20 42 24 38 28 35C30 30 34 26 36 20L36 10L43 16C48 14 58 16 64 24C74 34 78 56 76 70L74 80L78 80L78 90Z",
  ],
  detail: ["M44 22C50 30 56 44 54 60", "M33 80H66"],
  dots: [
    [37, 31, 2.3],
    [23.5, 44, 1.4],
  ],
};

export const PIECE_SHAPES: Readonly<Record<number, PieceShape>> = {
  [PAWN]: PAWN_SHAPE,
  [KNIGHT]: KNIGHT_SHAPE,
  [BISHOP]: BISHOP_SHAPE,
  [ROOK]: ROOK_SHAPE,
  [QUEEN]: QUEEN_SHAPE,
  [KING]: KING_SHAPE,
};
