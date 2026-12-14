import type { GridGameSpec, GridState } from "../../kits/grid";
import { otherSeat, type Seat } from "../../match/seats";

/** Bubble Nim: a 6 by 6 sheet; press a run of neighbouring bubbles in one row; pressing the last one loses. */
export const ROWS = 6;
export const COLUMNS = 6;
export const BUBBLES = ROWS * COLUMNS;

/** Core action: press the bubbles `from` to `to` (inclusive columns) of `row`, with `from <= to`. */
export interface NimAction {
  readonly row: number;
  readonly from: number;
  readonly to: number;
}

export interface NimState extends GridState {
  /** Row-major, `row * COLUMNS + column`; true when the bubble is pressed down. */
  readonly pressed: readonly boolean[];
  /** The seat that wins the round once the sheet is empty (the rival of whoever pressed the last bubble). */
  readonly winner: Seat | null;
  /** The last run pressed, for the pop animation. */
  readonly last: (NimAction & { readonly seat: Seat }) | null;
  /** Unpressed bubbles left. */
  readonly left: number;
}

const isIndex = (value: unknown, limit: number): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value < limit;

/** Whether `action` is a well-formed run of unpressed bubbles with no pressed bubble inside it. */
export const isRun = (pressed: readonly boolean[], action: NimAction): boolean => {
  if (!isIndex(action?.row, ROWS) || !isIndex(action.from, COLUMNS) || !isIndex(action.to, COLUMNS))
    return false;
  if (action.from > action.to) return false;
  for (let column = action.from; column <= action.to; column += 1) {
    if (pressed[action.row * COLUMNS + column]) return false;
  }
  return true;
};

export const initialState = (firstSeat: Seat): NimState => ({
  turn: firstSeat,
  pressed: Array.from({ length: BUBBLES }, () => false),
  winner: null,
  last: null,
  left: BUBBLES,
});

/** Lengths of the stretches of unpressed bubbles, row by row (a pressed bubble splits a row). */
export const stretchLengths = (pressed: readonly boolean[]): number[] => {
  const lengths: number[] = [];
  for (let row = 0; row < ROWS; row += 1) {
    let run = 0;
    for (let column = 0; column < COLUMNS; column += 1) {
      if (pressed[row * COLUMNS + column]) {
        if (run > 0) lengths.push(run);
        run = 0;
      } else {
        run += 1;
      }
    }
    if (run > 0) lengths.push(run);
  }
  return lengths;
};

/** Every run a seat may press: every sub-run inside every stretch of unpressed bubbles. */
export const allRuns = (state: NimState): NimAction[] => {
  if (state.winner !== null) return [];
  const runs: NimAction[] = [];
  for (let row = 0; row < ROWS; row += 1) {
    for (let from = 0; from < COLUMNS; from += 1) {
      for (let to = from; to < COLUMNS; to += 1) {
        if (state.pressed[row * COLUMNS + to]) break;
        runs.push({ row, from, to });
      }
    }
  }
  return runs;
};

export const pressRun = (state: NimState, seat: Seat, action: NimAction): NimState => {
  if (!isRun(state.pressed, action)) {
    throw new RangeError(`bubble nim: ${JSON.stringify(action)} is not a run of unpressed bubbles`);
  }
  const pressed = state.pressed.slice();
  for (let column = action.from; column <= action.to; column += 1) {
    pressed[action.row * COLUMNS + column] = true;
  }
  const left = state.left - (action.to - action.from + 1);
  return {
    turn: otherSeat(seat),
    pressed,
    winner: left === 0 ? otherSeat(seat) : null,
    last: { ...action, seat },
    left,
  };
};

/** Identity of an action for the legality check; anything that is not a run never matches. */
export const runKey = (action: NimAction): string =>
  typeof action?.row === "number" ? `${action.row},${action.from},${action.to}` : "invalid";

export const nimSpec: GridGameSpec<NimState, NimAction> = {
  id: "55-bubble-nim",
  match: { pointsToWin: 2, maxRounds: 3 },
  botThinkTicks: { 1: 36, 2: 48, 3: 60 },
  init: ({ firstSeat }) => initialState(firstSeat),
  legalActions: (state) => allRuns(state),
  play: pressRun,
  result: (state) => state.winner,
  score: (state) => ({ p1: state.left, p2: state.left }),
  actionKey: runKey,
};
