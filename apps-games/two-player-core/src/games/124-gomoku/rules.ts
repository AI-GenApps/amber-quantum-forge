import { otherSeat, type Seat } from "../../match/seats";
import type { InitContext, RoundOutcome } from "../../match/types";
import type { GomokuAction, GomokuState, GomokuView } from "./types";

export const SIZE = 15;
export const CELLS = SIZE * SIZE;
export const LINE = 5;

const STEPS = [
  [1, 0],
  [0, 1],
  [1, 1],
  [-1, 1],
] as const;

export const markOf = (seat: Seat): 1 | 2 => (seat === "p1" ? 1 : 2);

export const initialState = ({ firstSeat }: Pick<InitContext, "firstSeat">): GomokuState => ({
  cells: Array<number>(CELLS).fill(0),
  turn: firstSeat,
  moves: 0,
  last: null,
  line: null,
  winner: null,
});

/** The cells of every line of five or more through `cell`, ascending, or null. */
export function winningCells(cells: readonly number[], cell: number): number[] | null {
  const mark = cells[cell];
  if (!mark) return null;
  const won = new Set<number>();
  for (const [dx, dy] of STEPS) {
    const run = [cell];
    for (const way of [1, -1]) {
      let x = (cell % SIZE) + dx * way;
      let y = Math.floor(cell / SIZE) + dy * way;
      while (x >= 0 && x < SIZE && y >= 0 && y < SIZE && cells[y * SIZE + x] === mark) {
        run.push(y * SIZE + x);
        x += dx * way;
        y += dy * way;
      }
    }
    if (run.length >= LINE) for (const at of run) won.add(at);
  }
  return won.size ? [...won].sort((a, b) => a - b) : null;
}

export function isLegal(state: GomokuState, seat: Seat, action: GomokuAction): boolean {
  return state.winner === null && state.turn === seat && state.cells[action?.cell] === 0;
}

export function legalActions(state: GomokuState, seat: Seat): GomokuAction[] {
  if (state.winner !== null || state.turn !== seat) return [];
  return state.cells.flatMap((mark, cell) => (mark ? [] : [{ cell }]));
}

export function apply(state: GomokuState, seat: Seat, { cell }: GomokuAction): GomokuState {
  if (!isLegal(state, seat, { cell })) throw new RangeError(`gomoku: ${seat} cannot take ${cell}`);
  const cells = [...state.cells];
  cells[cell] = markOf(seat);
  const moves = state.moves + 1;
  const line = winningCells(cells, cell);
  const winner = line ? seat : moves === CELLS ? "draw" : null;
  return { cells, turn: winner ? null : otherSeat(seat), moves, last: cell, line, winner };
}

export const outcome = (state: GomokuState): RoundOutcome | null =>
  state.winner ? { winner: state.winner } : null;

export const view = (state: GomokuState, seat: Seat): GomokuView => ({
  you: seat,
  cells: [...state.cells],
  turn: state.turn,
  moves: state.moves,
  last: state.last,
  line: state.line && [...state.line],
  winner: state.winner,
});
