import { type Board, createBoard, setCell } from "../../kits/grid";
import { otherSeat, type Seat } from "../../match/seats";

/** A cell holds a seat's mark (Red draws the cross, Blue the ring) or nothing. */
export type Mark = Seat | null;

export const BOARD_SIZE = 3;
export const CELL_COUNT = BOARD_SIZE * BOARD_SIZE;

/** The only action: place your mark on a cell, numbered row by row from 0 (top left) to 8. */
export interface TicTacToeAction {
  readonly cell: number;
}

export interface TicTacToeState {
  readonly board: Board<Mark>;
  readonly turn: Seat;
  /** The seat that made a line, "draw" on a full board, null while the round runs. */
  readonly winner: Seat | "draw" | null;
  /** The three cells of the winning line, for the round-end highlight. */
  readonly line: readonly number[] | null;
}

/** Every straight line: 3 rows, 3 columns and 2 diagonals, as cell numbers. */
export const LINES: readonly (readonly [number, number, number])[] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export const initialState = (firstSeat: Seat): TicTacToeState => ({
  board: createBoard<Mark>(BOARD_SIZE, BOARD_SIZE, null),
  turn: firstSeat,
  winner: null,
  line: null,
});

export const markAt = (state: TicTacToeState, cell: number): Mark =>
  state.board.cells[cell] ?? null;

export const emptyCells = (board: Board<Mark>): number[] =>
  board.cells.flatMap((mark, cell) => (mark === null ? [cell] : []));

/** The first line fully owned by `seat`, or null. */
export const lineOf = (board: Board<Mark>, seat: Seat): readonly number[] | null =>
  LINES.find((line) => line.every((cell) => board.cells[cell] === seat)) ?? null;

/** True for a whole-number cell on the board. Guards against bad input from outside the core. */
export const isCell = (cell: unknown): cell is number =>
  typeof cell === "number" && Number.isInteger(cell) && cell >= 0 && cell < CELL_COUNT;

/** Cells `seat` may take: every empty cell while the round runs, none once it is decided. */
export const legalCells = (state: TicTacToeState): number[] =>
  state.winner === null ? emptyCells(state.board) : [];

/** Places `seat`'s mark and hands the turn over; settles the round when a line or a full board appears. */
export const place = (
  state: TicTacToeState,
  seat: Seat,
  action: TicTacToeAction,
): TicTacToeState => {
  if (!isCell(action.cell) || state.board.cells[action.cell] !== null || state.winner !== null) {
    throw new RangeError(`tic-tac-toe: cell ${String(action.cell)} cannot take a mark now`);
  }
  const board = setCell(
    state.board,
    { x: action.cell % BOARD_SIZE, y: Math.floor(action.cell / BOARD_SIZE) },
    seat,
  );
  const line = lineOf(board, seat);
  const full = emptyCells(board).length === 0;
  return {
    board,
    turn: otherSeat(seat),
    winner: line ? seat : full ? "draw" : null,
    line,
  };
};

/** Lines where `seat` holds two cells and the third is empty: the seat's open threats. */
export const openTwos = (board: Board<Mark>, seat: Seat): number => {
  let count = 0;
  for (const line of LINES) {
    const marks = line.map((cell) => board.cells[cell]);
    if (marks.filter((m) => m === seat).length === 2 && marks.includes(null)) count += 1;
  }
  return count;
};
