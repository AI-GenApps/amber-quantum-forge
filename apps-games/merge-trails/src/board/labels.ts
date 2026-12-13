import { EMPTY, ICE, KEY, LOCK, STONE } from "@web-games/merge-trails-core";

/** A screen-reader name for a cell: "Tier 3", "Key", "Stone" ... */
export const cellName = (cell: number): string => {
  if (cell === EMPTY) return "Empty";
  if (cell === KEY) return "Key";
  if (cell === STONE) return "Stone";
  if (cell === ICE) return "Ice";
  if (cell === LOCK) return "Lock";
  return `Tier ${cell}`;
};

/** "Tier 3, row 2, column 4" (rows and columns count from 1). */
export const cellLabel = (cell: number, index: number, size: number): string =>
  `${cellName(cell)}, row ${Math.floor(index / size) + 1}, column ${(index % size) + 1}`;

/** The whole board as one sentence, for the board's own label. */
export const boardSummary = (cells: readonly number[], size: number): string => {
  const parts = cells.flatMap((cell, index) =>
    cell === EMPTY ? [] : [cellLabel(cell, index, size)],
  );
  return `${size} by ${size} board. ${parts.length === 0 ? "No tiles." : parts.join(". ")}.`;
};
