import { CELLS, DIRECTION_NAMES, type Direction, tierName } from "@web-games/hex-hive-core";

export const DIRECTION_LABELS: readonly string[] = [
  "north-east",
  "south-east",
  "south",
  "south-west",
  "north-west",
  "north",
];

export const directionLabel = (direction: Direction): string =>
  DIRECTION_LABELS[direction] ?? DIRECTION_NAMES[direction] ?? "";

/** Row 1..5 from the top and the position 1..n from the left, for screen readers. */
export const cellPosition = (cell: number): { row: number; position: number; rowSize: number } => {
  const at = CELLS[cell] ?? { q: 0, r: 0 };
  const rowCells = CELLS.filter((other) => other.r === at.r);
  return {
    row: at.r + 3,
    position: rowCells.findIndex((other) => other.q === at.q) + 1,
    rowSize: rowCells.length,
  };
};

export const tileLabel = (tier: number, cell: number): string => {
  const { row, position } = cellPosition(cell);
  return `${tierName(tier)}, tier ${tier}, row ${row}, position ${position}`;
};

export const emptyLabel = (cell: number): string => {
  const { row, position } = cellPosition(cell);
  return `Empty cell, row ${row}, position ${position}`;
};
