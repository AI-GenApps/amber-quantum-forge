/**
 * A 6 by 6 grid of dots has 5 by 5 boxes and 60 lines. Lines are numbered horizontals first
 * (6 rows of 5, row-major), then verticals (5 rows of 6, row-major).
 */
export const DOTS = 6;
export const BOXES_PER_SIDE = DOTS - 1;
export const BOX_COUNT = BOXES_PER_SIDE * BOXES_PER_SIDE;
export const HORIZONTALS = DOTS * BOXES_PER_SIDE;
export const LINE_COUNT = HORIZONTALS * 2;

export const horizontalLine = (dotRow: number, column: number): number =>
  dotRow * BOXES_PER_SIDE + column;
export const verticalLine = (row: number, dotColumn: number): number =>
  HORIZONTALS + row * DOTS + dotColumn;

/** The four lines around box `box` (row-major): top, bottom, left, right. */
export const linesOfBox = (box: number): readonly [number, number, number, number] => {
  const row = Math.floor(box / BOXES_PER_SIDE);
  const column = box % BOXES_PER_SIDE;
  return [
    horizontalLine(row, column),
    horizontalLine(row + 1, column),
    verticalLine(row, column),
    verticalLine(row, column + 1),
  ];
};

/** `BOX_LINES[box]`: the four lines around each box. */
export const BOX_LINES: readonly (readonly number[])[] = Array.from(
  { length: BOX_COUNT },
  (_, box) => linesOfBox(box),
);

/** `LINE_BOXES[line]`: the one or two boxes a line borders. */
export const LINE_BOXES: readonly (readonly number[])[] = Array.from(
  { length: LINE_COUNT },
  (_, line) => BOX_LINES.flatMap((lines, box) => (lines.includes(line) ? [box] : [])),
);

export const isLine = (line: unknown): line is number =>
  Number.isInteger(line) && (line as number) >= 0 && (line as number) < LINE_COUNT;
