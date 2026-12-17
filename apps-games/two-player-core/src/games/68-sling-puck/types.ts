import type { Point } from "../../input/geometry";
import type { PerSeat, Seat } from "../../match/seats";

/** A puck in the world frame (seat 1 at the bottom). Ids 0 to 3 are seat 1's, 4 to 7 seat 2's. */
export interface Puck {
  readonly id: number;
  readonly owner: Seat;
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
}

/**
 * Actions, all in the seat's own frame (up is toward the rival's side):
 * - `aim` puts a puck under the finger with the pull vector from the puck to the finger. It is
 *   sent while dragging and written to the state.
 * - `release` launches the held pull; under 8 units it is cancelled.
 * - `cancel` drops the pull.
 */
export type SlingAction =
  | { readonly type: "aim"; readonly puck: number; readonly dx: number; readonly dy: number }
  | { readonly type: "release" }
  | { readonly type: "cancel" };

export type Stage = "aim" | "slide" | "beat" | "over";

/** The pull in place, in the world frame. */
export interface Held {
  readonly puck: number;
  readonly dx: number;
  readonly dy: number;
}

export interface FlickRecord {
  readonly seat: Seat;
  /** Null when the turn was skipped or the pull was too short. */
  readonly puck: number | null;
  readonly power: number;
  readonly skipped: boolean;
}

export interface SlingState {
  readonly tick: number;
  readonly turn: Seat;
  readonly stage: Stage;
  readonly stageTick: number;
  readonly pucks: readonly Puck[];
  /** Flicks taken, skipped turns included. */
  readonly flicks: PerSeat<number>;
  readonly held: Held | null;
  readonly last: FlickRecord | null;
  readonly winner: Seat | null;
  readonly draw: boolean;
}

/** One puck as a seat sees it (its own frame, own pucks flagged). */
export interface PuckView extends Point {
  readonly id: number;
  readonly own: boolean;
  readonly vx: number;
  readonly vy: number;
  /** On the rival's half, counted for its owner. */
  readonly across: boolean;
}

export interface HeldView {
  readonly puck: number;
  /** Pull vector in this seat's frame. */
  readonly dx: number;
  readonly dy: number;
  readonly power: number;
  /** False while the pull is shorter than 8 units: release then cancels. */
  readonly armed: boolean;
  /** A short aim line, 25% of the path, from the puck. */
  readonly line: readonly [Point, Point];
}

/** Nothing is hidden; the held pull is only given to the seat that holds it. */
export interface SlingView {
  readonly you: Seat;
  readonly turn: Seat;
  readonly yourTurn: boolean;
  readonly stage: Stage;
  readonly tick: number;
  readonly stageAge: number;
  readonly flickNo: number;
  readonly flicks: PerSeat<number>;
  readonly pucks: readonly PuckView[];
  /** Pucks still on their owner's side, for each seat (the badge). */
  readonly home: PerSeat<number>;
  /** Pucks across, for each seat. */
  readonly across: PerSeat<number>;
  readonly held: HeldView | null;
  readonly last: SlingState["last"];
  readonly winner: Seat | null;
  readonly draw: boolean;
}
