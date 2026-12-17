import type { Point } from "../../input/geometry";
import type { PerSeat, Seat } from "../../match/seats";

export type PieceKind = "queen" | "puck";

/** A piece in the world frame (seat 1 at the bottom). Id 0 is the queen, 1 to 9 seat 1's, 10 to 18 seat 2's. */
export interface Piece {
  readonly id: number;
  readonly kind: PieceKind;
  /** Null for the queen. */
  readonly owner: Seat | null;
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  /** In a pocket. A piece that goes back to the centre has down false again. */
  readonly down: boolean;
}

export interface Striker {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
}

/**
 * Actions, all in the seat's own frame (up is toward the rival's side):
 * - `slide` puts the striker on the baseline, `x` from 0 (left) to 1 (right); only before the pull.
 * - `aim` holds a pull vector from the striker to the finger; the strike flies the opposite way.
 * - `release` launches the held pull (under 8 units it is cancelled); `cancel` drops it.
 */
export type CarromAction =
  | { readonly type: "slide"; readonly x: number }
  | { readonly type: "aim"; readonly dx: number; readonly dy: number }
  | { readonly type: "release" }
  | { readonly type: "cancel" };

export type Stage = "slide" | "aim" | "roll" | "beat" | "over";

/** Where the queen stands: on the board, potted and waiting for a cover, or covered by its seat. */
export interface QueenState {
  readonly status: "board" | "pending" | "covered";
  readonly by: Seat | null;
}

/** What one strike came to, for the result beat and the view. */
export interface StrikeRecord {
  readonly seat: Seat;
  readonly own: number;
  readonly rival: number;
  readonly queen: "potted" | "returned" | "covered" | null;
  readonly foul: boolean;
  readonly skipped: boolean;
  readonly keeps: boolean;
}

export interface CarromState {
  readonly tick: number;
  readonly turn: Seat;
  readonly stage: Stage;
  readonly stageTick: number;
  readonly pieces: readonly Piece[];
  /** On the baseline while a turn is set up, moving while the strike rolls, null in the beat and at the end. */
  readonly striker: Striker | null;
  /** The pull in place, in the world frame. */
  readonly held: Point | null;
  readonly queen: QueenState;
  /** Strikes taken per seat, fouls and skipped turns included. */
  readonly strikes: PerSeat<number>;
  /** Pieces that went down on the strike now rolling, in order. */
  readonly potted: readonly number[];
  readonly strikerDown: boolean;
  readonly last: StrikeRecord | null;
  readonly winner: Seat | null;
  readonly draw: boolean;
}

export interface PieceView extends Point {
  readonly id: number;
  readonly kind: PieceKind;
  /** The seat's own puck. False for the queen and the rival's pucks. */
  readonly own: boolean;
  readonly vx: number;
  readonly vy: number;
  readonly down: boolean;
}

export interface HeldView {
  /** Pull vector in this seat's frame. */
  readonly dx: number;
  readonly dy: number;
  readonly power: number;
  /** False while the pull is shorter than 8 units: release then cancels. */
  readonly armed: boolean;
  /** The aim line from the striker to the first contact, in this seat's frame. */
  readonly line: readonly [Point, Point];
}

export interface StrikerView extends Point {
  readonly vx: number;
  readonly vy: number;
}

/** Everything is public; the held pull and aim line go to the seat that holds them. */
export interface CarromView {
  readonly you: Seat;
  readonly turn: Seat;
  readonly yourTurn: boolean;
  readonly stage: Stage;
  readonly tick: number;
  readonly stageAge: number;
  readonly strikeNo: number;
  readonly strikes: PerSeat<number>;
  /** All 19 pieces, down ones flagged. */
  readonly pieces: readonly PieceView[];
  /** Pucks down for each seat, whoever potted them. */
  readonly down: PerSeat<number>;
  /** Pucks still to pot for each seat. */
  readonly left: PerSeat<number>;
  /** Queen status; `by` is the real seat that potted her. */
  readonly queen: QueenState;
  readonly striker: StrikerView | null;
  /** The striker's place on this seat's baseline, 0 to 1 in this seat's frame. */
  readonly slide: number;
  readonly held: HeldView | null;
  readonly last: StrikeRecord | null;
  readonly winner: Seat | null;
  readonly draw: boolean;
}
