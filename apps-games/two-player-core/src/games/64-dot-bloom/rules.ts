import type { GridGameSpec, GridState } from "../../kits/grid";
import { otherSeat, type Seat } from "../../match/seats";

/** Dot Bloom: a 5 by 5 board; tap your own cell to add a dot; a cell with 4 dots bursts into its neighbours. */
export const SIZE = 5;
export const CELLS = SIZE * SIZE;
export const BURST_AT = 4;
/** After this many moves per seat the round is decided on cells, then dots. */
export const MOVES_PER_SEAT_LIMIT = 40;
/** Safety cap on burst waves; chip-firing on a board with edges always stops long before it. */
const MAX_WAVES = 500;

export type Owner = Seat | null;

/** Core action: tap cell `cell` (row-major, 0 to 24, in the first seat's view). */
export interface BloomAction {
  readonly cell: number;
}

export interface BloomState extends GridState {
  /** Owner of each cell; null for an empty cell. */
  readonly owner: readonly Owner[];
  /** Dots in each cell (0 to 3 once the board is stable). */
  readonly dots: readonly number[];
  /** Moves played so far, both seats together. */
  readonly moves: number;
  readonly winner: Seat | "draw" | null;
  /** The cell tapped last, for the tap animation. */
  readonly last: number | null;
  /** The burst waves of the last move, one list of cells per wave, for the burst animation. */
  readonly waves: readonly (readonly number[])[];
}

/** Where each seat starts: Red below the centre, Blue above it (a half turn apart). */
export const START_CELLS: Readonly<Record<Seat, number>> = { p1: 17, p2: 7 };
export const START_DOTS = 3;

const isCellIndex = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value < CELLS;

/** Orthogonal neighbours of every cell, built once. */
export const NEIGHBOURS: readonly (readonly number[])[] = Array.from(
  { length: CELLS },
  (_, cell) => {
    const row = Math.floor(cell / SIZE);
    const column = cell % SIZE;
    const list: number[] = [];
    if (row > 0) list.push(cell - SIZE);
    if (column < SIZE - 1) list.push(cell + 1);
    if (row < SIZE - 1) list.push(cell + SIZE);
    if (column > 0) list.push(cell - 1);
    return list;
  },
);

export const initialState = (firstSeat: Seat): BloomState => {
  const owner: Owner[] = Array.from({ length: CELLS }, () => null);
  const dots = Array.from({ length: CELLS }, () => 0);
  for (const seat of ["p1", "p2"] as const) {
    owner[START_CELLS[seat]] = seat;
    dots[START_CELLS[seat]] = START_DOTS;
  }
  return { turn: firstSeat, owner, dots, moves: 0, winner: null, last: null, waves: [] };
};

/** The cells `seat` owns (a cell that holds dots always has an owner). */
export const ownedCells = (state: BloomState, seat: Seat): number[] => {
  const cells: number[] = [];
  for (let cell = 0; cell < CELLS; cell += 1) if (state.owner[cell] === seat) cells.push(cell);
  return cells;
};

export const countCells = (state: BloomState, seat: Seat): number =>
  state.owner.reduce((n, owner) => (owner === seat ? n + 1 : n), 0);

export const countDots = (state: BloomState, seat: Seat): number =>
  state.dots.reduce((n, dots, cell) => (state.owner[cell] === seat ? n + dots : n), 0);

/**
 * Adds a dot to `cell` for `seat` and resolves every burst. All cells with 4 or more dots burst
 * together in a wave: each loses 4 dots and gives 1 to every neighbour, which becomes the mover's.
 * Returns the stable board and the cells of each wave.
 */
export const bloom = (
  owner: readonly Owner[],
  dots: readonly number[],
  seat: Seat,
  cell: number,
): { owner: Owner[]; dots: number[]; waves: number[][] } => {
  const nextOwner = owner.slice();
  const nextDots = dots.slice();
  nextDots[cell] = (nextDots[cell] ?? 0) + 1;
  const waves: number[][] = [];
  for (;;) {
    const burst: number[] = [];
    for (let at = 0; at < CELLS; at += 1) if ((nextDots[at] ?? 0) >= BURST_AT) burst.push(at);
    if (burst.length === 0) break;
    if (waves.length >= MAX_WAVES) throw new Error("dot bloom: a chain reaction did not settle");
    waves.push(burst);
    for (const at of burst) nextDots[at] = (nextDots[at] ?? 0) - BURST_AT;
    for (const at of burst) {
      for (const near of NEIGHBOURS[at] ?? []) {
        nextDots[near] = (nextDots[near] ?? 0) + 1;
        nextOwner[near] = seat;
      }
    }
    for (const at of burst) nextOwner[at] = (nextDots[at] ?? 0) > 0 ? seat : null;
  }
  return { owner: nextOwner, dots: nextDots, waves };
};

const decide = (state: BloomState, mover: Seat): Seat | "draw" | null => {
  const rival = otherSeat(mover);
  if (state.moves >= 2 && countCells(state, rival) === 0) return mover;
  if (state.moves < MOVES_PER_SEAT_LIMIT * 2) return null;
  const cells = countCells(state, "p1") - countCells(state, "p2");
  if (cells !== 0) return cells > 0 ? "p1" : "p2";
  const dots = countDots(state, "p1") - countDots(state, "p2");
  if (dots !== 0) return dots > 0 ? "p1" : "p2";
  return "draw";
};

export const tapCell = (state: BloomState, seat: Seat, action: BloomAction): BloomState => {
  if (!isCellIndex(action?.cell) || state.owner[action.cell] !== seat) {
    throw new RangeError(`dot bloom: ${seat} cannot tap ${JSON.stringify(action)}`);
  }
  const { owner, dots, waves } = bloom(state.owner, state.dots, seat, action.cell);
  const moved: BloomState = {
    turn: otherSeat(seat),
    owner,
    dots,
    moves: state.moves + 1,
    winner: null,
    last: action.cell,
    waves,
  };
  return { ...moved, winner: decide(moved, seat) };
};

export const bloomKey = (action: BloomAction): string =>
  typeof action?.cell === "number" ? String(action.cell) : "invalid";

export const bloomSpec: GridGameSpec<BloomState, BloomAction> = {
  id: "64-dot-bloom",
  match: { pointsToWin: 2, maxRounds: 3 },
  botThinkTicks: { 1: 36, 2: 48, 3: 60 },
  init: ({ firstSeat }) => initialState(firstSeat),
  legalActions: (state, seat) =>
    state.winner === null ? ownedCells(state, seat).map((cell) => ({ cell })) : [],
  play: tapCell,
  result: (state) => state.winner,
  score: (state) => ({ p1: countCells(state, "p1"), p2: countCells(state, "p2") }),
  actionKey: bloomKey,
};
