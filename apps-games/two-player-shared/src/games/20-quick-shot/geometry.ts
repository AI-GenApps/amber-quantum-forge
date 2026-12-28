import { type Board, HEIGHT, ROWS, WIDTH } from "@web-games/two-player-core/games/20-quick-shot";

/** The range is drawn in its own 360 by 300 units and scaled into the seat's region. */
export interface RangeLayout {
  readonly scale: number;
  readonly left: number;
  readonly top: number;
}

/** Pixels kept free above the range for the score line and below it for the hint. */
const HEAD = 44;
const FOOT = 34;

export const rangeLayout = (size: { width: number; height: number }): RangeLayout => {
  const scale = Math.max(0.3, Math.min(size.width / WIDTH, (size.height - HEAD - FOOT) / HEIGHT));
  return {
    scale,
    left: (size.width - WIDTH * scale) / 2,
    top: HEAD + Math.max(0, (size.height - HEAD - FOOT - HEIGHT * scale) / 2),
  };
};

/** Height above the bottom, in range points, as a y in the drawing (which grows downward). */
export const yOf = (height: number): number => HEIGHT - height;

/** The y of a board's row centre in the drawing. */
export const rowY = (row: number): number => yOf(ROWS[row] ?? 0);

/** A flat-topped hexagon of circumradius `r` centred on the origin. */
export const hexPoints = (r: number): string =>
  Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i;
    return `${(Math.cos(a) * r).toFixed(2)},${(Math.sin(a) * r).toFixed(2)}`;
  }).join(" ");

/** Height of a board's row above the bottom, in range points. */
export const heightOfBoard = (board: Board): number => ROWS[board.row] ?? 0;
