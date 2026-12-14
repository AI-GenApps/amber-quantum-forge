import type { Point, Size } from "@web-games/two-player-core";

export const COLS = 4;
export const ROWS = 6;
export const CARDS = COLS * ROWS;

const EDGE = 16;
const MARGIN = 8;
const GAP = 4;
const ROW_GAP = 3;
const HEAD = 28;
const BAR = 56;
const SECTION_GAP = 6;
const SHEET_HEAD = 44;

/** Where everything sits inside one seat region, in pixels of the seat's own upright frame. */
export interface AqLayout {
  readonly width: number;
  readonly height: number;
  readonly headH: number;
  readonly cardW: number;
  readonly cardH: number;
  readonly gridLeft: number;
  readonly gridTop: number;
  readonly gridW: number;
  readonly gridH: number;
  readonly barTop: number;
  readonly barH: number;
  readonly sheetHeadH: number;
  readonly sheetTop: number;
  readonly sheetRowH: number;
  readonly sheetColW: number;
  readonly margin: number;
  readonly gap: number;
}

export const aqLayout = ({ width, height }: Size): AqLayout => {
  const cardW = Math.max(40, Math.floor((width - MARGIN * 2 - GAP * (COLS - 1)) / COLS));
  const room = height - EDGE - HEAD - SECTION_GAP - BAR - SECTION_GAP;
  const cardH = Math.max(30, Math.min(50, Math.floor((room - ROW_GAP * (ROWS - 1)) / ROWS)));
  const gridW = cardW * COLS + GAP * (COLS - 1);
  const gridH = cardH * ROWS + ROW_GAP * (ROWS - 1);
  const gridTop = HEAD + SECTION_GAP / 2;
  const sheetTop = SHEET_HEAD + 2;
  const sheetRows = 6;
  const sheetRowH = Math.floor((height - EDGE - sheetTop - GAP * (sheetRows - 1)) / sheetRows);
  return {
    width,
    height,
    headH: HEAD,
    cardW,
    cardH,
    gridLeft: Math.floor((width - gridW) / 2),
    gridTop,
    gridW,
    gridH,
    barTop: gridTop + gridH + SECTION_GAP,
    barH: BAR,
    sheetHeadH: SHEET_HEAD,
    sheetTop,
    sheetRowH,
    sheetColW: Math.floor((width - MARGIN * 2 - GAP * 2) / 3),
    margin: MARGIN,
    gap: GAP,
  };
};

/** Top-left of the card at a grid position (0 to 23, row by row). */
export const cardOrigin = (layout: AqLayout, position: number): Point => ({
  x: layout.gridLeft + (position % COLS) * (layout.cardW + GAP),
  y: layout.gridTop + Math.floor(position / COLS) * (layout.cardH + ROW_GAP),
});

/** The grid position under a point in the seat's frame, or null outside the grid. */
export const positionAt = (layout: AqLayout, point: Point): number | null => {
  const col = Math.floor((point.x - layout.gridLeft + GAP / 2) / (layout.cardW + GAP));
  const row = Math.floor((point.y - layout.gridTop + ROW_GAP / 2) / (layout.cardH + ROW_GAP));
  if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return null;
  if (point.x < layout.gridLeft - GAP || point.x > layout.gridLeft + layout.gridW + GAP)
    return null;
  return row * COLS + col;
};

/** Top-left of the question button `index` (0 to 17) in the three-column sheet. */
export const sheetOrigin = (layout: AqLayout, index: number): Point => ({
  x: layout.margin + (index % 3) * (layout.sheetColW + GAP),
  y: layout.sheetTop + Math.floor(index / 3) * (layout.sheetRowH + GAP),
});
