import type { GridGameSpec, GridState } from "../../kits/grid";
import { otherSeat, type Seat } from "../../match/seats";

/** Nine small boards of nine cells; both are row-major (0 is top left, 4 is the centre). */
export const SIZE = 3;
export const BOARDS = SIZE * SIZE;
export const CELLS = SIZE * SIZE;
export const CELL_COUNT = BOARDS * CELLS;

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

export type Mark = Seat | null;
/** Who owns a small board: a seat (it won a line), "none" (full, no line) or null (still open). */
export type BoardOwner = Seat | "none" | null;

/** Core action: a cell inside a small board, both indices row-major. */
export interface SuperAction {
  readonly board: number;
  readonly cell: number;
}

export interface SuperState extends GridState {
  /** 81 marks, small board by small board: cell `c` of board `b` is at `b * 9 + c`. */
  readonly cells: readonly Mark[];
  /** The 9 small boards. */
  readonly owners: readonly BoardOwner[];
  /** The small board the seat to move must play in, or null for the free choice. */
  readonly forced: number | null;
  readonly winner: Seat | "draw" | null;
  /** The winning line on the big grid (three board indices), when a seat won by a line. */
  readonly line: readonly [number, number, number] | null;
  readonly last: SuperAction | null;
  /** Marks on the grid. */
  readonly moves: number;
}

export const initialState = (firstSeat: Seat): SuperState => ({
  cells: Array.from({ length: CELL_COUNT }, () => null),
  owners: Array.from({ length: BOARDS }, () => null),
  forced: null,
  turn: firstSeat,
  winner: null,
  line: null,
  last: null,
  moves: 0,
});

const isIndex = (value: unknown, limit: number): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value < limit;

export const isAction = (action: unknown): action is SuperAction => {
  const a = action as Partial<SuperAction> | null | undefined;
  return isIndex(a?.board, BOARDS) && isIndex(a?.cell, CELLS);
};

export const markAt = (state: SuperState, board: number, cell: number): Mark =>
  state.cells[board * CELLS + cell] ?? null;

/** The three-in-a-row `seat` has among `values`, or null. */
export const lineOf = <T>(values: readonly T[], owns: (value: T) => boolean) =>
  LINES.find(([a, b, c]) => owns(values[a] as T) && owns(values[b] as T) && owns(values[c] as T)) ??
  null;

/** Boards where the seat to move may play: the forced board, or every open board (free choice). */
export const playableBoards = (state: SuperState): readonly number[] => {
  if (state.winner !== null) return [];
  if (state.forced !== null) return [state.forced];
  const open: number[] = [];
  for (let board = 0; board < BOARDS; board += 1)
    if (state.owners[board] === null) open.push(board);
  return open;
};

/** Every cell the seat to move may play, board by board, then cell by cell. */
export const legalMoves = (state: SuperState): readonly SuperAction[] => {
  const moves: SuperAction[] = [];
  for (const board of playableBoards(state)) {
    for (let cell = 0; cell < CELLS; cell += 1) {
      if (markAt(state, board, cell) === null) moves.push({ board, cell });
    }
  }
  return moves;
};

/** Empty cells of `board` that would complete a line for `seat` (two marks in a line, third cell empty). */
export const winningCells = (state: SuperState, board: number, seat: Seat): readonly number[] => {
  if (state.owners[board] !== null) return [];
  const found: number[] = [];
  for (const line of LINES) {
    const marks = line.map((cell) => markAt(state, board, cell));
    const empty = line.filter((_, i) => marks[i] === null);
    if (empty.length === 1 && marks.filter((m) => m === seat).length === 2)
      found.push(empty[0] as number);
  }
  return found;
};

const countOwned = (owners: readonly BoardOwner[], seat: Seat): number =>
  owners.filter((owner) => owner === seat).length;

/** Plays one mark; hands the turn over and sets the next forced board. */
export const place = (state: SuperState, seat: Seat, action: SuperAction): SuperState => {
  if (state.winner !== null) throw new Error("super tic tac toe: the round is over");
  if (!isAction(action))
    throw new RangeError("super tic tac toe: the move needs a board and a cell from 0 to 8");
  const { board, cell } = action;
  if (state.owners[board] !== null)
    throw new RangeError(`super tic tac toe: board ${board} is already decided`);
  if (state.forced !== null && state.forced !== board) {
    throw new RangeError(`super tic tac toe: the move must be played in board ${state.forced}`);
  }
  if (markAt(state, board, cell) !== null)
    throw new RangeError(`super tic tac toe: cell ${board}:${cell} is taken`);
  const cells = state.cells.slice();
  cells[board * CELLS + cell] = seat;
  const small = cells.slice(board * CELLS, board * CELLS + CELLS);
  const owners = state.owners.slice();
  if (lineOf(small, (m) => m === seat)) owners[board] = seat;
  else if (small.every((m) => m !== null)) owners[board] = "none";
  const line = owners[board] === seat ? lineOf(owners, (o) => o === seat) : null;
  const allDecided = owners.every((owner) => owner !== null);
  let winner: SuperState["winner"] = null;
  if (line) winner = seat;
  else if (allDecided) {
    const mine = countOwned(owners, seat);
    const theirs = countOwned(owners, otherSeat(seat));
    winner = mine === theirs ? "draw" : mine > theirs ? seat : otherSeat(seat);
  }
  return {
    cells,
    owners,
    forced: owners[cell] === null ? cell : null,
    turn: otherSeat(seat),
    winner,
    line,
    last: { board, cell },
    moves: state.moves + 1,
  };
};

export const superSpec: GridGameSpec<SuperState, SuperAction> = {
  id: "9-super-tic-tac-toe",
  match: { pointsToWin: 1, maxRounds: 1 },
  botThinkTicks: { 1: 36, 2: 48, 3: 60 },
  init: ({ firstSeat }) => initialState(firstSeat),
  legalActions: (state) => legalMoves(state),
  play: place,
  result: (state) => state.winner,
  score: (state) => ({ p1: countOwned(state.owners, "p1"), p2: countOwned(state.owners, "p2") }),
  actionKey: (action) => (isAction(action) ? `${action.board}:${action.cell}` : "invalid"),
};
