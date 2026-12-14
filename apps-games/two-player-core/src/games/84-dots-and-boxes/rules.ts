import type { GridGameSpec, GridState } from "../../kits/grid";
import { otherSeat, type PerSeat, type Seat } from "../../match/seats";
import { BOX_COUNT, BOX_LINES, isLine, LINE_BOXES, LINE_COUNT } from "./geometry";

export interface DotsState extends GridState {
  /** Who drew each line (`null` while undrawn); the view colours lines with it. */
  readonly lines: readonly (Seat | null)[];
  /** Who owns each box once its fourth side is drawn. */
  readonly owners: readonly (Seat | null)[];
  /** Sides drawn around each box (0 to 4); three means a free box is waiting. */
  readonly sides: readonly number[];
  /** Boxes per seat. */
  readonly score: PerSeat<number>;
  readonly drawn: number;
  /** The last line drawn, for the pulse. */
  readonly last: number | null;
  /** Boxes the last line completed (0, 1 or 2). */
  readonly completed: readonly number[];
  /** The seat with more boxes once all lines are drawn, else null. 25 boxes: never a draw. */
  readonly winner: Seat | null;
}

/** Core action: draw one line (0 to 59, see `geometry.ts`). */
export interface DotsAction {
  readonly line: number;
}

export const initialState = (firstSeat: Seat): DotsState => ({
  turn: firstSeat,
  lines: Array.from({ length: LINE_COUNT }, () => null),
  owners: Array.from({ length: BOX_COUNT }, () => null),
  sides: Array.from({ length: BOX_COUNT }, () => 0),
  score: { p1: 0, p2: 0 },
  drawn: 0,
  last: null,
  completed: [],
  winner: null,
});

export const undrawnLines = (state: DotsState): number[] => {
  if (state.winner !== null) return [];
  const open: number[] = [];
  for (let line = 0; line < LINE_COUNT; line += 1) if (state.lines[line] === null) open.push(line);
  return open;
};

/**
 * Draws a line. A line that completes one or two boxes gives them to the drawer, who moves
 * again; any other line hands the turn over. The round ends when all 60 lines are drawn.
 */
export const drawLine = (state: DotsState, seat: Seat, action: DotsAction): DotsState => {
  const { line } = action;
  if (state.winner !== null || state.turn !== seat || !isLine(line) || state.lines[line] !== null) {
    throw new RangeError(`dots and boxes: ${seat} cannot draw line ${String(line)} now`);
  }
  const lines = state.lines.slice();
  lines[line] = seat;
  const sides = state.sides.slice();
  const owners = state.owners.slice();
  const completed: number[] = [];
  for (const box of LINE_BOXES[line] ?? []) {
    sides[box] = (sides[box] ?? 0) + 1;
    if (sides[box] === 4) {
      owners[box] = seat;
      completed.push(box);
    }
  }
  const score = { ...state.score, [seat]: state.score[seat] + completed.length };
  const drawn = state.drawn + 1;
  const done = drawn === LINE_COUNT;
  return {
    turn: completed.length > 0 ? seat : otherSeat(seat),
    lines,
    owners,
    sides,
    score,
    drawn,
    last: line,
    completed,
    winner: done ? (score.p1 > score.p2 ? "p1" : "p2") : null,
  };
};

/** Lines that would complete a box for the seat to move. */
export const capturingLines = (state: DotsState): number[] =>
  undrawnLines(state).filter((line) =>
    (LINE_BOXES[line] ?? []).some((box) => state.sides[box] === 3),
  );

/** Lines that give no box a third side. */
export const safeLines = (state: DotsState): number[] =>
  undrawnLines(state).filter((line) =>
    (LINE_BOXES[line] ?? []).every((box) => (state.sides[box] ?? 0) < 2),
  );

/** The sides of box `box` that are still open, for the notch hint. */
export const openSides = (state: DotsState, box: number): number[] =>
  (BOX_LINES[box] ?? []).filter((line) => state.lines[line] === null);

export const lineKey = (action: DotsAction): string =>
  isLine(action?.line) ? `line ${action.line}` : "invalid";

export const dotsSpec: Pick<
  GridGameSpec<DotsState, DotsAction>,
  "id" | "match" | "init" | "legalActions" | "play" | "result" | "score" | "actionKey"
> = {
  id: "84-dots-and-boxes",
  match: { pointsToWin: 1, maxRounds: 1 },
  init: ({ firstSeat }) => initialState(firstSeat),
  legalActions: (state, seat) =>
    state.turn === seat ? undrawnLines(state).map((line) => ({ line })) : [],
  play: drawLine,
  result: (state) => state.winner,
  score: (state) => state.score,
  actionKey: lineKey,
};
