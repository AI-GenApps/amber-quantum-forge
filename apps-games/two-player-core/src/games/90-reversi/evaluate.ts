import type { Seat } from "../../match/seats";
import { CELLS, type ReversiState } from "./rules";

/** Value of a settled position stays far above any heuristic, so a won game is always preferred. */
export const TERMINAL = 100_000;

/** Static square values: corners high, edges mildly positive, centre neutral. */
const BASE: readonly number[] = [
  100, 8, 10, 6, 6, 10, 8, 100, 8, 0, 1, 1, 1, 1, 0, 8, 10, 1, 3, 2, 2, 3, 1, 10, 6, 1, 2, 0, 0, 2,
  1, 6, 6, 1, 2, 0, 0, 2, 1, 6, 10, 1, 3, 2, 2, 3, 1, 10, 8, 0, 1, 1, 1, 1, 0, 8, 100, 8, 10, 6, 6,
  10, 8, 100,
];

/** Squares next to a corner: [square, corner, penalty]. X squares (diagonal) hurt more than C squares (edge). */
const RISKY: ReadonlyArray<readonly [number, number, number]> = [
  [9, 0, -50],
  [14, 7, -50],
  [49, 56, -50],
  [54, 63, -50],
  [1, 0, -20],
  [8, 0, -20],
  [6, 7, -20],
  [15, 7, -20],
  [48, 56, -20],
  [57, 56, -20],
  [55, 63, -20],
  [62, 63, -20],
];
const RISK_OF = new Map(RISKY.map(([cell, corner, penalty]) => [cell, { corner, penalty }]));

const isCorner = (cell: number): boolean => BASE[cell] === 100;

/** Per-square weight, with the squares next to a still-empty corner made unattractive. */
export const squareWeight = (cell: number, empty: (corner: number) => boolean): number => {
  const risk = RISK_OF.get(cell);
  return risk !== undefined && empty(risk.corner) ? risk.penalty : (BASE[cell] ?? 0);
};

/** Square preference used to order moves so the search prunes more. */
export const ORDER: readonly number[] = Array.from({ length: CELLS }, (_, cell) =>
  squareWeight(cell, () => true),
);

/** Empty squares at which the evaluation switches to the exact disc difference. */
export const ENDGAME_EMPTIES = 10;

export const emptiesOf = (state: ReversiState): number => CELLS - state.counts.p1 - state.counts.p2;

/**
 * How good an unfinished position is for `seat`: weighted squares, corners and mobility early,
 * the plain disc difference in the last ten empties. Always well below `TERMINAL`.
 */
export const evaluateReversi = (state: ReversiState, seat: Seat): number => {
  const own = state.counts[seat];
  const rival = state.counts[seat === "p1" ? "p2" : "p1"];
  if (emptiesOf(state) <= ENDGAME_EMPTIES) return (own - rival) * 100;
  const cells = state.board.cells;
  const cornerFree = (corner: number): boolean => cells[corner] === null;
  let total = 0;
  for (let cell = 0; cell < CELLS; cell += 1) {
    const disc = cells[cell];
    if (disc === null) continue;
    const weight = squareWeight(cell, cornerFree) + (isCorner(cell) ? 30 : 0);
    total += disc === seat ? weight : -weight;
  }
  // Only the seat to move has its moves counted: cheap, and it still rewards keeping the choice.
  const mobility = state.legal.length * (state.turn === seat ? 6 : -6);
  return total + mobility;
};
