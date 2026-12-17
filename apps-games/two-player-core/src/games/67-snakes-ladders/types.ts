import type { PerSeat, Seat } from "../../match/seats";
import type { BoardJump } from "./board";

export type SnakesAction = { readonly type: "roll" };

/** The last turn, for the view to animate: the die, the squares the token stepped over, the jump. */
export interface SnakesMove {
  readonly seat: Seat;
  readonly roll: number;
  readonly from: number;
  /** Squares stepped over one at a time, ending on the landing square (never past 100). */
  readonly steps: readonly number[];
  /** The ladder or snake taken after landing, if any. */
  readonly jump: BoardJump | null;
  readonly to: number;
}

export interface SnakesState {
  /** Square of each token; 0 before the first roll. */
  readonly tokens: PerSeat<number>;
  /** The seat to roll. */
  readonly turn: Seat;
  readonly winner: Seat | null;
  readonly lastMove: SnakesMove | null;
  /** Rolls made this race. */
  readonly rolls: number;
}

/** Everything in a race is public: both tokens, the last die and whose turn it is. */
export interface SnakesView {
  readonly you: Seat;
  readonly turn: Seat;
  readonly tokens: PerSeat<number>;
  readonly winner: Seat | null;
  readonly lastMove: SnakesMove | null;
  readonly lastRoll: number | null;
  readonly rolls: number;
}
