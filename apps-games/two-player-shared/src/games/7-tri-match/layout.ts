import { FACE_H, FACE_W } from "./shapes";

const GAP = 6;
export const STATUS_H = 30;
export const CLAIM_H = 56;
const SIDE_PAD = 10;
/** Gaps between head, table and button, the table's own padding, and a little air. */
export const FRAME = 2 * GAP + 16 + 8;

export interface TableLayout {
  readonly cols: number;
  readonly cardW: number;
  readonly cardH: number;
}

/**
 * Three rows of cards that grow by columns (4 for 12 cards up to 7 for 21). The cards fill the
 * seat's width, or its free height when that is tighter, and keep the face's proportions.
 */
export const tableLayout = (
  cards: number,
  width: number,
  height: number,
  mode: "local" | "stack" | "dock" = "local",
): TableLayout => {
  const dock = mode === "dock";
  const rows = mode === "stack" && cards > 18 && width < 364 ? 4 : 3;
  const cols = Math.max(4, Math.ceil(cards / rows));
  const byWidth = (width - 2 * SIDE_PAD - GAP * (cols - 1)) / cols;
  const free = height - (dock ? 24 : STATUS_H + CLAIM_H + FRAME);
  const byHeight = ((free - (rows - 1) * GAP) / rows) * (FACE_W / FACE_H);
  const cardW = Math.max(40, Math.floor(Math.min(byWidth, byHeight)));
  return { cols, cardW, cardH: Math.round((cardW * FACE_H) / FACE_W) };
};
