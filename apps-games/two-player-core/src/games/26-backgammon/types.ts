import type { PerSeat, Seat } from "../../match/seats";

/** Checkers per seat. */
export const CHECKERS = 15;
/** Points on the board, indexed 0 to 23. */
export const POINTS = 24;
/** Single checker moves and passed rolls in all after which the lower pip count wins. */
export const MOVE_LIMIT = 400;

/**
 * Signed checker counts per point: positive for Red (seat 1, moves from 23 down to 0, home 0 to 5),
 * negative for Blue (seat 2, moves from 0 up to 23, home 18 to 23).
 */
export interface Board {
  readonly points: readonly number[];
  readonly bar: PerSeat<number>;
  readonly off: PerSeat<number>;
}

/** Where a checker starts a single-die move: a point, or the bar. */
export type MoveSource = number | "bar";

export interface BackgammonMove {
  readonly from: MoveSource;
  readonly die: number;
}

export type BackgammonAction =
  | { readonly type: "roll" }
  | { readonly type: "move"; readonly from: MoveSource; readonly die: number };

export type BackgammonPhase = "roll" | "move" | "over";

/** The latest roll, kept for display; `blocked` when the seat had no legal move and lost the turn. */
export interface RollRecord {
  readonly seat: Seat;
  readonly dice: readonly [number, number];
  readonly blocked: boolean;
}

export interface BackgammonState extends Board {
  readonly turn: Seat;
  readonly phase: BackgammonPhase;
  /** Dice still to play this turn (four of a kind after doubles); empty before the roll. */
  readonly remaining: readonly number[];
  readonly roll: RollRecord | null;
  /** Single moves plus passed rolls so far. */
  readonly moves: number;
  readonly winner: Seat | "draw" | null;
  /** True when the game ended at `MOVE_LIMIT` and was decided by the pip count. */
  readonly capped: boolean;
}

/** Everything is public, so the view is the state seen from one seat. */
export interface BackgammonView extends BackgammonState {
  readonly you: Seat;
}
