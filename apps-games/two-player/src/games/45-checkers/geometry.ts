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
}

export const checkersLayout = ({ width, height }: Size): CheckersLayout => {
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
  };
};

/** Centre of the dark square `square` in the seat's frame. */
export const squareCentre = (layout: CheckersLayout, square: number): Point => ({
  x: layout.left + (columnOf(square) + 0.5) * layout.cell,
  y: layout.boardTop + (rowOf(square) + 0.5) * layout.cell,
});

/** The dark square under a finger, or null on a light square or off the board. */
export const squareFromPoint = (layout: CheckersLayout, point: Point): number | null => {
  const column = Math.floor((point.x - layout.left) / layout.cell);
  const row = Math.floor((point.y - layout.boardTop) / layout.cell);
  const square = squareAt(row, column);
  return square < 0 ? null : square;
};
