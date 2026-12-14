import type { Board, GridGameSpec, GridState } from "../../kits/grid";
import { otherSeat, type PerSeat, type Seat } from "../../match/seats";

/** Standard 8 by 8 disc-flipping game. Cells are row-major: `cell = y * 8 + x`, row 0 is the top row. */
export const SIZE = 8;
export const CELLS = SIZE * SIZE;

export type Cell = Seat | null;

export interface ReversiState extends GridState {
  readonly board: Board<Cell>;
  /** Squares the seat to move may play, in board order. Empty once the round is over. */
  readonly legal: readonly number[];
  /** The seat with more discs, "draw" for equal counts, null while the round runs. */
  readonly winner: Seat | "draw" | null;
  readonly counts: PerSeat<number>;
  /** The square of the last placed disc, for the flip wave. */
  readonly last: number | null;
  /** Squares the last move flipped, in the order they were found. */
  readonly flipped: readonly number[];
  /** The seat that had no move after the last placement and was skipped, for the "No move" banner. */
  readonly passed: Seat | null;
  /** Discs placed so far (the four starting discs do not count). */
  readonly moves: number;
}

/** Core action: place a disc on a square (0 to 63, row-major from the seat's own point of view). */
export interface ReversiAction {
  readonly cell: number;
}

const DIRECTIONS: readonly (readonly [number, number])[] = [
  [-1, -1],
  [0, -1],
  [1, -1],
  [-1, 0],
  [1, 0],
  [-1, 1],
  [0, 1],
  [1, 1],
];

/**
 * The discs a disc of `seat` placed on `cell` would flip, over all eight directions.
 * Empty when the square is taken, off the board or brackets nothing.
 */
export const flipsFor = (cells: readonly Cell[], cell: number, seat: Seat): number[] => {
  if (cells[cell] !== null) return [];
  const x0 = cell % SIZE;
  const y0 = Math.floor(cell / SIZE);
  const flips: number[] = [];
  for (const [dx, dy] of DIRECTIONS) {
    const run: number[] = [];
    let x = x0 + dx;
    let y = y0 + dy;
    while (x >= 0 && x < SIZE && y >= 0 && y < SIZE) {
      const here = y * SIZE + x;
      const disc = cells[here];
      if (disc === null) break;
      if (disc === seat) {
        flips.push(...run);
        break;
      }
      run.push(here);
      x += dx;
      y += dy;
    }
  }
  return flips;
};

/** Every square where `seat` flips at least one disc, in board order. */
export const legalCells = (cells: readonly Cell[], seat: Seat): number[] => {
  const legal: number[] = [];
  for (let cell = 0; cell < CELLS; cell += 1) {
    if (flipsFor(cells, cell, seat).length > 0) legal.push(cell);
  }
  return legal;
};

export const countDiscs = (cells: readonly Cell[]): PerSeat<number> => {
  let p1 = 0;
  let p2 = 0;
  for (const disc of cells) {
    if (disc === "p1") p1 += 1;
    else if (disc === "p2") p2 += 1;
  }
  return { p1, p2 };
};

const STARTING_DISCS: ReadonlyArray<readonly [number, Seat]> = [
  [3 * SIZE + 3, "p2"],
  [3 * SIZE + 4, "p1"],
  [4 * SIZE + 3, "p1"],
  [4 * SIZE + 4, "p2"],
];

export const initialState = (firstSeat: Seat): ReversiState => {
  const cells: Cell[] = Array.from({ length: CELLS }, () => null);
  for (const [cell, seat] of STARTING_DISCS) cells[cell] = seat;
  return {
    board: { width: SIZE, height: SIZE, cells },
    turn: firstSeat,
    legal: legalCells(cells, firstSeat),
    winner: null,
    counts: countDiscs(cells),
    last: null,
    flipped: [],
    passed: null,
    moves: 0,
  };
};

const decide = (counts: PerSeat<number>): Seat | "draw" =>
  counts.p1 === counts.p2 ? "draw" : counts.p1 > counts.p2 ? "p1" : "p2";

/**
 * Places a disc and flips every bracketed line. Then hands the turn over: a seat with no move is
 * skipped inside this call, and when neither seat can move the round ends.
 */
export const place = (state: ReversiState, seat: Seat, action: ReversiAction): ReversiState => {
  const flips = flipsFor(state.board.cells, action.cell, seat);
  if (state.winner !== null || state.turn !== seat || flips.length === 0) {
    throw new RangeError(`reversi: ${seat} cannot play square ${String(action.cell)} now`);
  }
  const cells = state.board.cells.slice();
  cells[action.cell] = seat;
  for (const flip of flips) cells[flip] = seat;
  const counts = countDiscs(cells);
  const rival = otherSeat(seat);
  const base = {
    board: { width: SIZE, height: SIZE, cells },
    counts,
    last: action.cell,
    flipped: flips,
    moves: state.moves + 1,
  };
  const rivalMoves = legalCells(cells, rival);
  if (rivalMoves.length > 0) {
    return { ...base, turn: rival, legal: rivalMoves, winner: null, passed: null };
  }
  const ownMoves = legalCells(cells, seat);
  if (ownMoves.length > 0) {
    return { ...base, turn: seat, legal: ownMoves, winner: null, passed: rival };
  }
  return { ...base, turn: rival, legal: [], winner: decide(counts), passed: null };
};

/** Identity of an action for the legality check; a square that is not a number never matches. */
export const cellKey = (action: ReversiAction): string =>
  Number.isInteger(action?.cell) ? `cell ${action.cell}` : "invalid";

export const reversiSpecBase: Pick<
  GridGameSpec<ReversiState, ReversiAction>,
  "id" | "match" | "init" | "legalActions" | "play" | "result" | "score" | "actionKey"
> = {
  id: "90-reversi",
  match: { pointsToWin: 1, maxRounds: 1 },
  init: ({ firstSeat }) => initialState(firstSeat),
  legalActions: (state, seat) => (state.turn === seat ? state.legal.map((cell) => ({ cell })) : []),
  play: place,
  result: (state) => state.winner,
  score: (state) => state.counts,
  actionKey: cellKey,
};
