import type { Point, Size } from "@web-games/two-player-core";

/**
 * Board geometry of the view. The core numbers the 32 dark squares 0 to 31, row-major from the top-left
 * of the first seat's view (four per row); this maps a number to a cell of the 8 by 8 drawing and back.
 * The render test checks it against the hops the core offers.
 */
export const SIZE = 8;
export const SQUARES = 32;

export const rowOf = (square: number): number => Math.floor(square / 4);
export const columnOf = (square: number): number =>
  (square % 4) * 2 + (rowOf(square) % 2 === 0 ? 1 : 0);

/** The dark square at (row, column), or -1 off the board or on a light square. */
export const squareAt = (row: number, column: number): number => {
  if (row < 0 || row >= SIZE || column < 0 || column >= SIZE) return -1;
  if ((row + column) % 2 === 0) return -1;
  return row * 4 + (column >> 1);
};

const EDGE = 16;
const SIDE = 12;
const STATUS = 26;
const GAP = 6;

/** Where the board sits inside one seat region, in pixels of the seat's own upright frame. */
export interface CheckersLayout {
  readonly width: number;
  readonly height: number;
  readonly cell: number;
  readonly left: number;
  readonly statusTop: number;
  readonly boardTop: number;
  /** True for the top seat: its board is turned so its own squares (0 to 11) sit at the bottom of its frame. */
  readonly flip: boolean;
}

export const checkersLayout = ({ width, height }: Size, flip = false): CheckersLayout => {
  const cell = Math.max(
    8,
    Math.floor(Math.min((width - SIDE * 2) / SIZE, (height - EDGE - STATUS - GAP * 2) / SIZE)),
  );
  const top = Math.max(0, (height - EDGE - (STATUS + GAP + SIZE * cell)) / 2);
  return {
    width,
    height,
    cell,
    left: (width - SIZE * cell) / 2,
    statusTop: top,
    boardTop: top + STATUS + GAP,
    flip,
  };
};

/** Row and column of `square` as drawn in the seat's frame (the top seat sees the board turned 180 degrees). */
export const rowIn = (layout: CheckersLayout, square: number): number =>
  layout.flip ? SIZE - 1 - rowOf(square) : rowOf(square);
export const columnIn = (layout: CheckersLayout, square: number): number =>
  layout.flip ? SIZE - 1 - columnOf(square) : columnOf(square);

/** Top-left corner of the cell of `square` in the seat's frame. */
export const squareOrigin = (layout: CheckersLayout, square: number): Point => ({
  x: layout.left + columnIn(layout, square) * layout.cell,
  y: layout.boardTop + rowIn(layout, square) * layout.cell,
});

/** Centre of the dark square `square` in the seat's frame. */
export const squareCentre = (layout: CheckersLayout, square: number): Point => ({
  x: layout.left + (columnIn(layout, square) + 0.5) * layout.cell,
  y: layout.boardTop + (rowIn(layout, square) + 0.5) * layout.cell,
});

/** The dark square under a finger, or null on a light square or off the board. */
export const squareFromPoint = (layout: CheckersLayout, point: Point): number | null => {
  const column = Math.floor((point.x - layout.left) / layout.cell);
  const row = Math.floor((point.y - layout.boardTop) / layout.cell);
  const inside = row >= 0 && row < SIZE && column >= 0 && column < SIZE;
  const square = inside
    ? layout.flip
      ? squareAt(SIZE - 1 - row, SIZE - 1 - column)
      : squareAt(row, column)
    : -1;
  return square < 0 ? null : square;
};
