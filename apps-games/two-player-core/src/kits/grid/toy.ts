import { otherSeat, type Seat } from "../../match/seats";
import {
  type Board,
  type Coord,
  cellAt,
  countCells,
  createBoard,
  findCells,
  findLine,
  setCell,
} from "./board";
import { createGridGame, type GridGameSpec, type GridState } from "./game";

/**
 * "Line Three": the demo game for the grid kit. Two seats place marks on a 4 by 4 board; the first
 * to get three in a straight line (across, down or diagonally) wins, a full board is a draw. It
 * exists to exercise the board model, the turn controller, the minimax bot and the renderer.
 */
export type LineMark = Seat | null;

export interface LineThreeState extends GridState {
  readonly board: Board<LineMark>;
  readonly winner: Seat | "draw" | null;
  /** The three cells that won, for highlighting. */
  readonly line: readonly Coord[] | null;
}

export type LineThreeAction = Coord;

export const LINE_THREE_SIZE = 4;
export const LINE_THREE_LENGTH = 3;

const emptyCells = (board: Board<LineMark>): Coord[] => findCells(board, (mark) => mark === null);

/** Cells a mark of `seat` sits in that belong to a run, counted for the heuristic. */
const reach = (board: Board<LineMark>, seat: Seat): number =>
  findCells(board, (mark) => mark === seat).filter((c) => {
    const probe = setCell(board, c, seat);
    return findLine(probe, 2, (mark) => mark === seat) !== null;
  }).length;

export const lineThreeSpec: GridGameSpec<LineThreeState, LineThreeAction> = {
  id: "9101-grid-line-three",
  match: { pointsToWin: 2, countdownTicks: 6, roundEndTicks: 6 },
  minimax: {
    maxNodes: 6000,
    levels: {
      1: { depth: 1, blunder: 0.4 },
      2: { depth: 2, blunder: 0.1 },
      3: { depth: 3, blunder: 0 },
    },
  },
  init: ({ firstSeat }) => ({
    board: createBoard<LineMark>(LINE_THREE_SIZE, LINE_THREE_SIZE, null),
    turn: firstSeat,
    winner: null,
    line: null,
  }),
  legalActions: (state) => (state.winner === null ? emptyCells(state.board) : []),
  play: (state, seat, at) => {
    const board = setCell(state.board, at, seat);
    const line = findLine(board, LINE_THREE_LENGTH, (mark) => mark === seat);
    const full = countCells(board, (mark) => mark === null) === 0;
    return {
      board,
      turn: otherSeat(seat),
      winner: line ? seat : full ? "draw" : null,
      line,
    };
  },
  result: (state) => state.winner,
  evaluate: (state, seat) => reach(state.board, seat) - reach(state.board, otherSeat(seat)),
  actionKey: (at) => `${at.x},${at.y}`,
};

export const lineThreeCore = createGridGame(lineThreeSpec);

/** The mark at a cell, for the renderer. */
export const lineMarkAt = (state: LineThreeState, at: Coord): LineMark => cellAt(state.board, at);
