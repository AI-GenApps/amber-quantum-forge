import {
  BASE,
  CASTLE,
  isOnRing,
  LANE_START,
  PAWNS,
  RING,
} from "@web-games/two-player-core/games/1-card-chase";

/** The board is an 11 by 11 grid of cells, each 10 drawing units wide. */
export const GRID = 11;
export const CELL = 10;
export const BOARD = GRID * CELL;

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** Whose pieces: "mine" is the seat that owns this copy (drawn at the bottom), "rival" the other. */
export type Side = "mine" | "rival";

/** The ring cell (column, row) of display square 0 to 39: square 0 is bottom middle, then clockwise. */
export const ringCell = (square: number): { col: number; row: number } => {
  const s = ((square % RING) + RING) % RING;
  if (s <= 5) return { col: 5 - s, row: 10 };
  if (s <= 15) return { col: 0, row: 10 - (s - 5) };
  if (s <= 25) return { col: s - 15, row: 0 };
  if (s <= 35) return { col: 10, row: s - 25 };
  return { col: 10 - (s - 35), row: 10 };
};

const centre = (col: number, row: number): Point => ({
  x: col * CELL + CELL / 2,
  y: row * CELL + CELL / 2,
});

/** Display square of a pawn on the ring: mine enter at 0 (bottom), the rival's at 20 (top). */
export const displaySquare = (side: Side, progress: number): number =>
  (side === "mine" ? 0 : RING / 2) + progress - 1;

/** The home lane cell of a pawn at progress 41 to 44: mine run up the middle column, the rival's down it. */
const laneCell = (side: Side, progress: number): { col: number; row: number } => {
  const step = progress - LANE_START;
  return { col: 5, row: side === "mine" ? 9 - step : 1 + step };
};

/** The castle of each side: the two halves of the centre cell, tower ends of the lanes. */
export const castlePoint = (side: Side): Point => ({
  x: BOARD / 2,
  y: BOARD / 2 + (side === "mine" ? 3 : -3),
});

/** The unused colours' dishes: decoration only, bottom right and top left. */
export const decorCentres: readonly Point[] = [
  { x: 85, y: 84 },
  { x: 25, y: 26 },
];

/** Where the dish for a side's waiting pawns is: bottom left for mine, top right for the rival. */
export const baseCentre = (side: Side): Point =>
  side === "mine" ? { x: 25, y: 84 } : { x: 85, y: 26 };

/** The slot of waiting pawn `index` in its dish. */
export const baseSlot = (side: Side, index: number): Point => {
  const at = baseCentre(side);
  const dx = (index - (PAWNS - 1) / 2) * 8;
  return { x: at.x + (side === "mine" ? dx : -dx), y: at.y };
};

/** Seat of a pawn at `progress`, drawn on this copy. `index` places waiting and castle pawns. */
export const pawnPoint = (side: Side, progress: number, index: number): Point => {
  if (progress === BASE) return baseSlot(side, index);
  if (progress >= CASTLE) {
    const at = castlePoint(side);
    return { x: at.x + (index - (PAWNS - 1) / 2) * 3.4, y: at.y };
  }
  if (isOnRing(progress)) {
    const cell = ringCell(displaySquare(side, progress));
    return centre(cell.col, cell.row);
  }
  const cell = laneCell(side, progress);
  return centre(cell.col, cell.row);
};

/** All 40 ring squares with their centres, for drawing the track. */
export const ringCells = (): readonly { square: number; col: number; row: number }[] =>
  Array.from({ length: RING }, (_, square) => ({ square, ...ringCell(square) }));

/** The four lane cells of a side. */
export const laneCells = (side: Side): readonly { col: number; row: number }[] =>
  [0, 1, 2, 3].map((step) => laneCell(side, LANE_START + step));
