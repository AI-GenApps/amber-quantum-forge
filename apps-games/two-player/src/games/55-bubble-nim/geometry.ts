import type { Point, Size } from "@web-games/two-player-core";

/** The sheet is 6 rows of 6 bubbles; the render test checks this against the core's state. */
export const ROWS = 6;
export const COLUMNS = 6;

const EDGE = 16;
const SIDE = 12;
const STATUS = 26;
const GAP = 12;

/** Where the sheet sits inside one seat region, in pixels of the seat's own upright frame. */
export interface NimLayout {
  readonly width: number;
  readonly height: number;
  readonly cell: number;
  readonly left: number;
  readonly statusTop: number;
  readonly sheetTop: number;
}

export const nimLayout = ({ width, height }: Size): NimLayout => {
  const cell = Math.max(
    8,
    Math.floor(Math.min((width - SIDE * 2) / COLUMNS, (height - EDGE - STATUS - GAP) / ROWS)),
  );
  const top = Math.max(0, (height - EDGE - (STATUS + GAP + ROWS * cell)) / 2);
  return {
    width,
    height,
    cell,
    left: (width - COLUMNS * cell) / 2,
    statusTop: top,
    sheetTop: top + STATUS + GAP,
  };
};

export const bubbleCentre = (layout: NimLayout, row: number, column: number): Point => ({
  x: layout.left + (column + 0.5) * layout.cell,
  y: layout.sheetTop + (row + 0.5) * layout.cell,
});

export interface Bubble {
  readonly row: number;
  readonly column: number;
}

/** The bubble under a finger, or null off the sheet. */
export const bubbleAt = (layout: NimLayout, point: Point): Bubble | null => {
  const column = Math.floor((point.x - layout.left) / layout.cell);
  const row = Math.floor((point.y - layout.sheetTop) / layout.cell);
  if (row < 0 || row >= ROWS || column < 0 || column >= COLUMNS) return null;
  return { row, column };
};

/** The column a sliding finger points at: the nearest column, even when it left the sheet sideways. */
export const columnNear = (layout: NimLayout, x: number): number =>
  Math.min(COLUMNS - 1, Math.max(0, Math.floor((x - layout.left) / layout.cell)));

/**
 * True when a finger that started in `row` is more than half a bubble above or below that row, or
 * off the sheet vertically: the press is cancelled.
 */
export const leftRow = (layout: NimLayout, row: number, y: number): boolean => {
  const centre = layout.sheetTop + (row + 0.5) * layout.cell;
  const sheetBottom = layout.sheetTop + ROWS * layout.cell;
  return Math.abs(y - centre) > layout.cell || y < layout.sheetTop || y >= sheetBottom;
};

/**
 * The run a slide builds: from the start bubble towards the finger's column, stopping before the
 * first pressed bubble or the row edge, so an illegal run can never be built.
 */
export const pendingRun = (
  pressed: readonly boolean[],
  row: number,
  start: number,
  towards: number,
): { from: number; to: number } => {
  const step = towards >= start ? 1 : -1;
  let end = start;
  while (end !== towards) {
    const next = end + step;
    if (next < 0 || next >= COLUMNS || pressed[row * COLUMNS + next]) break;
    end = next;
  }
  return { from: Math.min(start, end), to: Math.max(start, end) };
};
