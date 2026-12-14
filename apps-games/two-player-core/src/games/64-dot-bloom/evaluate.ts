import type { Seat } from "../../match/seats";
import { otherSeat } from "../../match/seats";
import { type BloomState, countCells, countDots, NEIGHBOURS, SIZE } from "./rules";

export const CELL_WEIGHT = 100;
export const DOT_WEIGHT = 8;
/** Bonus per rival cell a 3-dot cell of ours would flip by bursting. */
export const BURST_BONUS = 12;
/** Penalty per own cell next to a rival cell holding 3 dots (it is about to be flipped). */
export const EXPOSED_PENALTY = 10;
export const CORNER_BONUS = 3;
export const EDGE_BONUS = 1.5;

const edgeBonus = (cell: number): number => {
  const row = Math.floor(cell / SIZE);
  const column = cell % SIZE;
  const rim =
    (row === 0 || row === SIZE - 1 ? 1 : 0) + (column === 0 || column === SIZE - 1 ? 1 : 0);
  return rim === 2 ? CORNER_BONUS : rim === 1 ? EDGE_BONUS : 0;
};

/** What `seat` has on the board: cells, dots, threats it holds and weak spots it has. */
export const sideValue = (state: BloomState, seat: Seat): number => {
  const rival = otherSeat(seat);
  let value = CELL_WEIGHT * countCells(state, seat) + DOT_WEIGHT * countDots(state, seat);
  for (let cell = 0; cell < state.owner.length; cell += 1) {
    if (state.owner[cell] !== seat) continue;
    value += edgeBonus(cell);
    const near = NEIGHBOURS[cell] ?? [];
    if (state.dots[cell] === 3) {
      value += BURST_BONUS * near.filter((at) => state.owner[at] === rival).length;
    }
    if (near.some((at) => state.owner[at] === rival && state.dots[at] === 3)) {
      value -= EXPOSED_PENALTY;
    }
  }
  return value;
};

/** Heuristic value of an unfinished position for `seat` (larger is better, far below a win). */
export const evaluateBloom = (state: BloomState, seat: Seat): number =>
  sideValue(state, seat) - sideValue(state, otherSeat(seat));
