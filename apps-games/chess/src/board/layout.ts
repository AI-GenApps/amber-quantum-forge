import { fileOf, rankOf, type Square, toSquare } from "@web-games/chess-core";

export const SQUARE_UNITS = 100;
export const BOARD_UNITS = SQUARE_UNITS * 8;
export const BOARD_GUTTER_PX = 16;
export const BOARD_MAX_PX = 560;
export const MIN_SQUARE_PX = 38;

export interface BoardLayout {
  readonly square: number;
  readonly board: number;
}

export const layoutBoard = (
  viewportWidth: number,
  maxBoard: number = BOARD_MAX_PX,
): BoardLayout => {
  const available = Math.max(0, viewportWidth - 2 * BOARD_GUTTER_PX);
  const square = Math.floor(Math.min(available, maxBoard) / 8);
  return { square, board: square * 8 };
};

export interface Cell {
  readonly col: number;
  readonly row: number;
}

export const squareCell = (square: Square, flipped: boolean): Cell => ({
  col: flipped ? 7 - fileOf(square) : fileOf(square),
  row: flipped ? rankOf(square) : 7 - rankOf(square),
});

export const cellSquare = (col: number, row: number, flipped: boolean): Square =>
  toSquare(flipped ? 7 - col : col, flipped ? row : 7 - row);

export const squareOrigin = (square: Square, flipped: boolean): { x: number; y: number } => {
  const cell = squareCell(square, flipped);
  return { x: cell.col * SQUARE_UNITS, y: cell.row * SQUARE_UNITS };
};

export const squareCentre = (square: Square, flipped: boolean): { x: number; y: number } => {
  const origin = squareOrigin(square, flipped);
  return { x: origin.x + SQUARE_UNITS / 2, y: origin.y + SQUARE_UNITS / 2 };
};

export const squareFromUnits = (x: number, y: number, flipped: boolean): Square | null => {
  const col = Math.floor(x / SQUARE_UNITS);
  const row = Math.floor(y / SQUARE_UNITS);
  if (col < 0 || col > 7 || row < 0 || row > 7) return null;
  return cellSquare(col, row, flipped);
};

export const isLightSquare = (square: Square): boolean =>
  (fileOf(square) + rankOf(square)) % 2 === 1;

export type KeyMove = "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight";

export const moveFocus = (square: Square, key: KeyMove, flipped: boolean): Square => {
  const cell = squareCell(square, flipped);
  const col = Math.min(
    7,
    Math.max(0, cell.col + (key === "ArrowRight" ? 1 : key === "ArrowLeft" ? -1 : 0)),
  );
  const row = Math.min(
    7,
    Math.max(0, cell.row + (key === "ArrowDown" ? 1 : key === "ArrowUp" ? -1 : 0)),
  );
  return cellSquare(col, row, flipped);
};
