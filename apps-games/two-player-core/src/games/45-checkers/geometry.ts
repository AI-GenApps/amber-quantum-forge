/**
 * Board geometry. The 32 dark squares are numbered 0 to 31, row-major from the top-left of the first
 * seat's view (four per row). Seat 1 sits at the bottom, so its near-left corner (row 7, column 0)
 * is dark; the rival's near-left corner is the opposite corner, which shares that colour.
 */
export const ROWS = 8;
export const SQUARES = 32;

export const rowOf = (square: number): number => Math.floor(square / 4);
/** Column on the 8 by 8 board: dark squares are on odd rows+columns. */
export const columnOf = (square: number): number =>
  (square % 4) * 2 + (rowOf(square) % 2 === 0 ? 1 : 0);

/** The dark square at (row, column), or -1 when off the board or a light square. */
export const squareAt = (row: number, column: number): number => {
  if (row < 0 || row >= ROWS || column < 0 || column >= ROWS) return -1;
  if ((row + column) % 2 === 0) return -1;
  return row * 4 + (column >> 1);
};

/** Diagonal directions as [row step, column step]: the first two go up the screen (seat 1's forward). */
export const DIRECTIONS: readonly (readonly [number, number])[] = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
];

export interface Link {
  /** The square one diagonal step away, or -1. */
  readonly step: number;
  /** The square two diagonal steps away (a jump landing), or -1. */
  readonly jump: number;
}

/** The links of every square, in `DIRECTIONS` order, built once. */
const LINKS: readonly (readonly Link[])[] = Array.from({ length: SQUARES }, (_, square) =>
  DIRECTIONS.map(([dr, dc]) => ({
    step: squareAt(rowOf(square) + dr, columnOf(square) + dc),
    jump: squareAt(rowOf(square) + 2 * dr, columnOf(square) + 2 * dc),
  })),
);

const NONE: Link = { step: -1, jump: -1 };

/** The link of `square` in direction `direction` (an index into `DIRECTIONS`). */
export const linkOf = (square: number, direction: number): Link =>
  LINKS[square]?.[direction] ?? NONE;

/** The square jumped over when a piece goes from `from` to `to`, or -1 if that is not a jump. */
export const jumpedSquare = (from: number, to: number): number => {
  if (![0, 1, 2, 3].some((direction) => linkOf(from, direction).jump === to)) return -1;
  return squareAt((rowOf(from) + rowOf(to)) / 2, (columnOf(from) + columnOf(to)) / 2);
};
