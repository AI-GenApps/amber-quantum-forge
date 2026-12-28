import type { Point, Size } from "@web-games/two-player-core";

/** Nine small boards of nine cells, both row-major (matches the core; the render test checks it). */
export const BOARDS = 9;
export const CELLS = 9;
const SIDE = 12;
const STATUS = 26;
const EDGE = 16;
const GAP = 6;

/** Where the grid sits inside one seat region, in pixels of the seat's own upright frame. */
export interface SuperLayout {
  readonly width: number;
  readonly height: number;
  /** Side of one cell. */
  readonly cell: number;
  /** Space between two small boards. */
  readonly gap: number;
  /** Side of one small board. */
  readonly board: number;
  /** Side of the whole grid. */
  readonly side: number;
  readonly left: number;
  readonly top: number;
  readonly statusTop: number;
}

export const superLayout = ({ width, height }: Size): SuperLayout => {
  const avail = Math.min(width - SIDE * 2, height - STATUS - EDGE - GAP);
  let gap = Math.max(3, Math.round(avail * 0.016));
  let cell = Math.max(8, Math.floor((avail - gap * 2) / 9));
  gap = Math.max(3, Math.min(gap, Math.round(cell * 0.2)));
  cell = Math.max(8, Math.floor((avail - gap * 2) / 9));
  const board = cell * 3;
  const side = board * 3 + gap * 2;
  const content = STATUS + GAP + side;
  const statusTop = Math.max(0, (height - EDGE - content) / 2);
  return {
    width,
    height,
    cell,
    gap,
    board,
    side,
    left: (width - side) / 2,
    top: statusTop + STATUS + GAP,
    statusTop,
  };
};

/** Top left of small board `board` inside the grid (grid pixels, not seat pixels). */
export const boardOrigin = (layout: SuperLayout, board: number): Point => ({
  x: (board % 3) * (layout.board + layout.gap),
  y: Math.floor(board / 3) * (layout.board + layout.gap),
});

/** Centre of cell `cell` of small board `board`, in grid pixels. */
export const cellCentre = (layout: SuperLayout, board: number, cell: number): Point => {
  const o = boardOrigin(layout, board);
  return {
    x: o.x + ((cell % 3) + 0.5) * layout.cell,
    y: o.y + (Math.floor(cell / 3) + 0.5) * layout.cell,
  };
};

/** Centre of small board `board`, in grid pixels. */
export const boardCentre = (layout: SuperLayout, board: number): Point => {
  const o = boardOrigin(layout, board);
  return { x: o.x + layout.board / 2, y: o.y + layout.board / 2 };
};

export interface CellRef {
  readonly board: number;
  readonly cell: number;
}

const axis = (layout: SuperLayout, offset: number): { big: number; small: number } | null => {
  const unit = layout.board + layout.gap;
  const big = Math.floor(offset / unit);
  const within = offset - big * unit;
  if (offset < 0 || big > 2 || within >= layout.board) return null;
  return { big, small: Math.min(2, Math.floor(within / layout.cell)) };
};

/** The cell under a finger (seat pixels), or null off the grid or in the gap between boards. */
export const cellAtPoint = (layout: SuperLayout, point: Point): CellRef | null => {
  const x = axis(layout, point.x - layout.left);
  const y = axis(layout, point.y - layout.top);
  if (!x || !y) return null;
  return { board: y.big * 3 + x.big, cell: y.small * 3 + x.small };
};

/** Seat-pixel centre of a cell. */
export const cellScreenCentre = (layout: SuperLayout, board: number, cell: number): Point => {
  const c = cellCentre(layout, board, cell);
  return { x: layout.left + c.x, y: layout.top + c.y };
};

const WORDS = [
  "top left",
  "top",
  "top right",
  "left",
  "centre",
  "right",
  "bottom left",
  "bottom",
  "bottom right",
] as const;

export const positionName = (index: number): string => WORDS[index] ?? "";

/** One line for a cell: "centre board, top left". */
export const cellLabel = ({ board, cell }: CellRef): string =>
  `${positionName(board)} board, ${positionName(cell)}`;
