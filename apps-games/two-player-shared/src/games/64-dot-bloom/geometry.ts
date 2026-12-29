import type { Point, Size } from "@web-games/two-player-core";

/** The board is 5 by 5, cells numbered row-major from the top-left of seat 1's view. */
export const SIZE = 5;
export const CELLS = SIZE * SIZE;

const EDGE = 16;
const SIDE = 12;
const STATUS = 26;
const GAP = 12;

/** Where the board sits inside one seat region, in pixels of the seat's own upright frame. */
export interface BloomLayout {
  readonly flipped: boolean;
  readonly width: number;
  readonly height: number;
  readonly cell: number;
  readonly left: number;
  readonly statusTop: number;
  readonly boardTop: number;
}

export const bloomLayout = ({ width, height }: Size, flipped = false): BloomLayout => {
  const cell = Math.max(
    8,
    Math.floor(Math.min((width - SIDE * 2) / SIZE, (height - EDGE - STATUS - GAP) / SIZE)),
  );
  const top = Math.max(0, (height - EDGE - (STATUS + GAP + SIZE * cell)) / 2);
  return {
    flipped,
    width,
    height,
    cell,
    left: (width - SIZE * cell) / 2,
    statusTop: top,
    boardTop: top + STATUS + GAP,
  };
};

export const boardIndex = (layout: BloomLayout, cell: number) =>
  layout.flipped ? CELLS - 1 - cell : cell;

export const cellCentre = (layout: BloomLayout, cell: number): Point => {
  const index = boardIndex(layout, cell);
  return {
    x: layout.left + ((index % SIZE) + 0.5) * layout.cell,
    y: layout.boardTop + (Math.floor(index / SIZE) + 0.5) * layout.cell,
  };
};

/** The cell under a finger, or null off the board. */
export const cellAtPoint = (layout: BloomLayout, point: Point): number | null => {
  const column = Math.floor((point.x - layout.left) / layout.cell);
  const row = Math.floor((point.y - layout.boardTop) / layout.cell);
  if (row < 0 || row >= SIZE || column < 0 || column >= SIZE) return null;
  return boardIndex(layout, row * SIZE + column);
};

/** Directions to the four neighbours as (dx, dy) steps, in the order up, right, down, left. */
export const STEPS: readonly (readonly [number, number])[] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];
