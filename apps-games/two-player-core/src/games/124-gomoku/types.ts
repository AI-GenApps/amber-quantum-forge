import type { Seat } from "../../match/seats";

export interface GomokuAction {
  /** `y * 15 + x`. */
  cell: number;
}

export interface GomokuState {
  /** 225 values: 0 empty, 1 p1, 2 p2. */
  cells: number[];
  turn: Seat | null;
  moves: number;
  last: number | null;
  /** Every cell of the winning lines, in ascending order. */
  line: number[] | null;
  winner: Seat | "draw" | null;
}

export interface GomokuView extends GomokuState {
  you: Seat;
}
