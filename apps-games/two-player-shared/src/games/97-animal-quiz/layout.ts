import type { Point, Size } from "@web-games/two-player-core";

const COLS = 4;
const ROWS = 6;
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
  readonly columns: number;
  readonly sheetColumns: number;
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

export const aqLayout = ({ width, height }: Size, online = false): AqLayout => {
  const columns = online && height < 410 && width >= 600 ? 8 : COLS;
  const rows = CARDS / columns;
  const sheetColumns = columns === 8 ? 6 : 3;
  const head = online ? 40 : HEAD;
  const cardW = Math.max(
    40,
    Math.min(
      online ? 120 : Infinity,
      Math.floor((width - MARGIN * 2 - GAP * (columns - 1)) / columns),
    ),
  );
  const room = height - EDGE - head - SECTION_GAP - BAR - SECTION_GAP;
  const cardH = Math.max(
    30,
    Math.min(online ? 92 : 50, Math.floor((room - ROW_GAP * (rows - 1)) / rows)),
  );
  const gridW = cardW * columns + GAP * (columns - 1);
  const gridH = cardH * rows + ROW_GAP * (rows - 1);
  const gridTop = head + SECTION_GAP / 2 + (online ? Math.max(0, (room - gridH) / 2) : 0);
  const sheetTop = SHEET_HEAD + 2;
  const sheetRows = 18 / sheetColumns;
  const sheetRowH = Math.floor((height - EDGE - sheetTop - GAP * (sheetRows - 1)) / sheetRows);
  return {
    width,
    height,
    columns,
    sheetColumns,
    headH: head,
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
    sheetColW: Math.floor((width - MARGIN * 2 - GAP * (sheetColumns - 1)) / sheetColumns),
    margin: MARGIN,
    gap: GAP,
  };
};

/** Top-left of the card at a grid position (0 to 23, row by row). */
export const cardOrigin = (layout: AqLayout, position: number): Point => ({
  x: layout.gridLeft + (position % layout.columns) * (layout.cardW + GAP),
  y: layout.gridTop + Math.floor(position / layout.columns) * (layout.cardH + ROW_GAP),
});

/** The grid position under a point in the seat's frame, or null outside the grid. */
export const positionAt = (layout: AqLayout, point: Point): number | null => {
  const col = Math.floor((point.x - layout.gridLeft + GAP / 2) / (layout.cardW + GAP));
  const row = Math.floor((point.y - layout.gridTop + ROW_GAP / 2) / (layout.cardH + ROW_GAP));
  if (col < 0 || col >= layout.columns || row < 0 || row >= CARDS / layout.columns) return null;
  if (point.x < layout.gridLeft - GAP || point.x > layout.gridLeft + layout.gridW + GAP)
    return null;
  return row * layout.columns + col;
};

/** Top-left of the question button `index` (0 to 17) in the three-column sheet. */
export const sheetOrigin = (layout: AqLayout, index: number): Point => ({
  x: layout.margin + (index % layout.sheetColumns) * (layout.sheetColW + GAP),
  y: layout.sheetTop + Math.floor(index / layout.sheetColumns) * (layout.sheetRowH + GAP),
});
