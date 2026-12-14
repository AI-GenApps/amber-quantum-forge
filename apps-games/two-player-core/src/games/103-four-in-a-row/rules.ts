import {
  type Board,
  type Coord,
  cellAt,
  createBoard,
  type GridGameSpec,
  type GridState,
  lineThrough,
  setCell,
} from "../../kits/grid";
import { otherSeat, type Seat } from "../../match/seats";

/** Gravity-drop four in a row: a 7 by 6 grid, discs fall to the lowest empty cell of a column. */
export const COLUMNS = 7;
export const ROWS = 6;
export const CONNECT = 4;

export type Cell = Seat | null;

export interface FourState extends GridState {
  /** Row 0 is the top row; discs settle in the highest row index that is empty. */
  readonly board: Board<Cell>;
  readonly winner: Seat | "draw" | null;
  /** The connected discs of the winning line (four or more, in cell order), for the pulse. */
  readonly line: readonly Coord[] | null;
  /** Discs on the grid. */
  readonly moves: number;
  /** Where the last disc landed, for the drop animation. */
  readonly last: Coord | null;
}

/** Core action: drop a disc in a column (0 is the left edge from the seat's own point of view). */
export interface FourAction {
  readonly column: number;
}

/** The row a disc dropped in `column` lands on, or -1 when the column is full or does not exist. */
export const landingRow = (board: Board<Cell>, column: number): number => {
  if (!Number.isInteger(column) || column < 0 || column >= board.width) return -1;
  for (let y = board.height - 1; y >= 0; y -= 1) {
    if (cellAt(board, { x: column, y }) === null) return y;
  }
  return -1;
};

const isCell = (cell: Cell, seat: Seat): boolean => cell === seat;

/** The connected line a disc of `seat` at `at` would complete, or null. */
export const lineAt = (board: Board<Cell>, at: Coord, seat: Seat): Coord[] | null =>
  lineThrough(board, at, CONNECT, (cell) => isCell(cell, seat));

/** Columns that still have room, left to right. */
export const openColumns = (state: FourState): readonly number[] => {
  if (state.winner !== null) return [];
  const open: number[] = [];
  for (let column = 0; column < state.board.width; column += 1) {
    if (landingRow(state.board, column) >= 0) open.push(column);
  }
  return open;
};

/** Whether `seat` would win by dropping in `column` now (ignores whose turn it is). */
export const winsByDropping = (state: FourState, seat: Seat, column: number): boolean => {
  const y = landingRow(state.board, column);
  if (y < 0) return false;
  const at = { x: column, y };
  return lineAt(setCell(state.board, at, seat), at, seat) !== null;
};

export const dropDisc = (state: FourState, seat: Seat, action: FourAction): FourState => {
  const y = landingRow(state.board, action.column);
  if (y < 0)
    throw new RangeError(`four in a row: column ${String(action.column)} cannot take a disc`);
  const at = { x: action.column, y };
  const board = setCell(state.board, at, seat);
  const line = lineAt(board, at, seat);
  const moves = state.moves + 1;
  const full = moves === board.width * board.height;
  return {
    board,
    turn: otherSeat(seat),
    winner: line ? seat : full ? "draw" : null,
    line: line ? [...line].sort((a, b) => a.y - b.y || a.x - b.x) : null,
    moves,
    last: at,
  };
};

/** Identity of an action for the legality check; a column that is not a number never matches. */
export const columnKey = (action: FourAction): string =>
  typeof action?.column === "number" ? `column ${action.column}` : "invalid";

export const fourInARowSpec: GridGameSpec<FourState, FourAction> = {
  id: "103-four-in-a-row",
  match: { pointsToWin: 2, maxRounds: 3 },
  init: ({ firstSeat }) => ({
    board: createBoard<Cell>(COLUMNS, ROWS, null),
    turn: firstSeat,
    winner: null,
    line: null,
    moves: 0,
    last: null,
  }),
  legalActions: (state) => openColumns(state).map((column) => ({ column })),
  play: dropDisc,
  result: (state) => state.winner,
  actionKey: columnKey,
};
