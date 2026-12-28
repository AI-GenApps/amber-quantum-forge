import type { Point, Size } from "@web-games/two-player-core";

/** The grid is 7 columns by 6 rows; the render test checks this against the core's board. */
export const COLUMNS = 7;
export const ROWS = 6;

/** Space kept clear at the screen edge side of a seat (home bar and notch). */
const EDGE = 16;
const SIDE = 12;
const STATUS = 26;
const GAP = 6;
/** The row above the grid where the ghost disc hovers, in cell sizes. */
const GHOST_ROWS = 0.9;

/** Where the board sits inside one seat region, all in pixels of the seat's own upright frame. */
export interface FourLayout {
  readonly width: number;
  readonly height: number;
  /** Side of one cell. */
  readonly cell: number;
  readonly left: number;
  readonly statusTop: number;
  readonly ghostTop: number;
  readonly boardTop: number;
}

export const fourLayout = ({ width, height }: Size): FourLayout => {
  const cell = Math.max(
    8,
    Math.floor(
      Math.min(
        (width - SIDE * 2) / COLUMNS,
        (height - EDGE - STATUS - GAP * 2) / (ROWS + GHOST_ROWS),
      ),
    ),
  );
  const content = STATUS + GAP + (ROWS + GHOST_ROWS) * cell;
  const top = Math.max(0, (height - EDGE - content) / 2);
  const ghostTop = top + STATUS + GAP;
  return {
    width,
    height,
    cell,
    left: (width - COLUMNS * cell) / 2,
    statusTop: top,
    ghostTop,
    boardTop: ghostTop + GHOST_ROWS * cell,
  };
};

/** Centre of the cell at column `x`, row `y` (row 0 is the top row). */
export const cellCentre = (layout: FourLayout, x: number, y: number): Point => ({
  x: layout.left + (x + 0.5) * layout.cell,
  y: layout.boardTop + (y + 0.5) * layout.cell,
});

/** Where the ghost disc hovers above column `x`. */
export const ghostCentre = (layout: FourLayout, x: number): Point => ({
  x: layout.left + (x + 0.5) * layout.cell,
  y: layout.ghostTop + (GHOST_ROWS * layout.cell) / 2,
});

/**
 * The column under a finger, or null when the finger is left or right of the grid, or above the
 * ghost row or below the grid: sliding out of the band cancels the drop.
 */
export const columnAt = (layout: FourLayout, point: Point): number | null => {
  const { cell } = layout;
  const top = layout.ghostTop - cell * 0.3;
  const bottom = layout.boardTop + ROWS * cell + cell * 0.6;
  if (point.y < top || point.y > bottom) return null;
  const column = Math.floor((point.x - layout.left) / cell);
  return column >= 0 && column < COLUMNS ? column : null;
};
