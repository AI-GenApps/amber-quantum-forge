import type { Point, Seat, Size } from "@web-games/two-player-core";
import type { Coord } from "@web-games/two-player-core/kits/grid";

const HEAD = 28;
const GAP = 6;
const EDGE = 16;
const SIDE_PAD = 8;

/** Where the board sits inside one seat region, in pixels of the seat's own upright frame. */
export interface ChessLayout {
  readonly width: number;
  readonly height: number;
  /** Side of one square. */
  readonly square: number;
  readonly left: number;
  readonly headTop: number;
  readonly boardTop: number;
}

export const chessLayout = ({ width, height }: Size): ChessLayout => {
  const square = Math.max(
    16,
    Math.floor(Math.min(width - SIDE_PAD * 2, height - EDGE - HEAD - GAP) / 8),
  );
  const content = HEAD + GAP + square * 8;
  const headTop = Math.max(0, (height - EDGE - content) / 2);
  return {
    width,
    height,
    square,
    left: (width - square * 8) / 2,
    headTop,
    boardTop: headTop + HEAD + GAP,
  };
};

/**
 * A board square is chess-core's number (a1 = 0, h1 = 7, a8 = 56), also read as the cell
 * `{ x: file, y: rank }`. `bottom` says whether the seat's pieces sit at the foot of its copy:
 * the seat that plays White sees rank 1 at the bottom, the other seat sees rank 8 there.
 */
export const cellOf = (square: number): Coord => ({ x: square & 7, y: square >> 3 });
export const squareOf = (at: Coord): number => at.y * 8 + at.x;

/** The display column and row (0 to 7, row 0 at the top) of a square in a seat's copy. */
export const displayOf = (square: number, whiteAtBottom: boolean): Coord => {
  const { x, y } = cellOf(square);
  return whiteAtBottom ? { x, y: 7 - y } : { x: 7 - x, y };
};

/** The square shown at a display column and row; the inverse of `displayOf`. */
export const squareAtDisplay = (col: number, row: number, whiteAtBottom: boolean): number =>
  whiteAtBottom ? (7 - row) * 8 + col : row * 8 + (7 - col);

export const whiteAtBottom = (seat: Seat, white: Seat): boolean => seat === white;

/** Top-left of a square's tile in the seat's frame. */
export const tileOrigin = (layout: ChessLayout, display: Coord): Point => ({
  x: layout.left + display.x * layout.square,
  y: layout.boardTop + display.y * layout.square,
});

/** The square under a point in the seat's frame, or null off the board. */
export const squareAtPoint = (
  layout: ChessLayout,
  point: Point,
  bottomWhite: boolean,
): number | null => {
  const col = Math.floor((point.x - layout.left) / layout.square);
  const row = Math.floor((point.y - layout.boardTop) / layout.square);
  if (col < 0 || col > 7 || row < 0 || row > 7) return null;
  return squareAtDisplay(col, row, bottomWhite);
};

const FILES = "abcdefgh";
export const squareName = (square: number): string =>
  `${FILES[square & 7] ?? "?"}${(square >> 3) + 1}`;
