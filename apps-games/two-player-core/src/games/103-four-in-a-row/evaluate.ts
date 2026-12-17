import { otherSeat, type Seat } from "../../match/seats";
import { COLUMNS, CONNECT, type FourState, ROWS } from "./rules";

/** Every run of four cells on the grid, as row-major cell indexes. */
const buildLines = (): readonly (readonly number[])[] => {
  const lines: number[][] = [];
  const dirs = [
    [1, 0],
    [0, 1],
    [1, 1],
    [1, -1],
  ] as const;
  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLUMNS; x += 1) {
      for (const [dx, dy] of dirs) {
        const endX = x + dx * (CONNECT - 1);
        const endY = y + dy * (CONNECT - 1);
        if (endX < 0 || endX >= COLUMNS || endY < 0 || endY >= ROWS) continue;
        lines.push(Array.from({ length: CONNECT }, (_, i) => (y + dy * i) * COLUMNS + x + dx * i));
      }
    }
  }
  return lines;
};

export const LINES = buildLines();

/** Value of a run of four holding `own` discs of one mark and none of the other: open twos and threes. */
const LINE_VALUE: readonly number[] = [0, 1, 6, 30, 0];
const CENTRE_BONUS = 4;

/**
 * How well `mark` stands against `rival` on a grid of numbers (0 empty, any other number a disc):
 * open lines of two and three for each side, plus the centre column. One pass over the grid.
 */
export const balanceOf = (cells: ArrayLike<number>, mark: number, rival: number): number => {
  let total = 0;
  for (const line of LINES) {
    let own = 0;
    let theirs = 0;
    for (const index of line) {
      const cell = cells[index];
      if (cell === mark) own += 1;
      else if (cell === rival) theirs += 1;
    }
    if (theirs === 0) total += LINE_VALUE[own] ?? 0;
    else if (own === 0) total -= LINE_VALUE[theirs] ?? 0;
  }
  const centre = Math.floor(COLUMNS / 2);
  for (let y = 0; y < ROWS; y += 1) {
    const cell = cells[y * COLUMNS + centre];
    if (cell === mark) total += CENTRE_BONUS;
    else if (cell === rival) total -= CENTRE_BONUS;
  }
  return total;
};

const markOf = (seat: Seat): number => (seat === "p1" ? 1 : 2);

/** Numeric grid for the search: 0 empty, 1 for seat 1, 2 for seat 2. */
export const numericCells = (state: FourState): Int8Array =>
  Int8Array.from(state.board.cells, (cell) => (cell === null ? 0 : markOf(cell)));

/** Open lines of two and three plus a centre bonus, for `seat` minus the rival. Far below a win. */
export const evaluateFour = (state: FourState, seat: Seat): number =>
  balanceOf(numericCells(state), markOf(seat), markOf(otherSeat(seat)));
