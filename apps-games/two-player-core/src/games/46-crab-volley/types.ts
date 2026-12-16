import type { PerSeat, Seat } from "../../match/seats";

/** `move`: run toward a target point in the seat's own frame. `release`: stop where you are. */
export type VolleyAction =
  | { readonly type: "move"; readonly x: number; readonly y: number }
  | { readonly type: "release" };

export interface Crab {
  readonly x: number;
  readonly y: number;
  /** Where the crab is running to (its own position when it is standing). */
  readonly tx: number;
  readonly ty: number;
  /** Fraction of the speed cap used in the last step (0 standing, 1 flat out). */
  readonly speed: number;
  /** Steps until the crab may hit again. */
  readonly cooldown: number;
}

export interface Ball {
  readonly x: number;
  readonly y: number;
  /** Height above the sand. */
  readonly z: number;
  readonly vx: number;
  readonly vy: number;
  readonly vz: number;
  readonly lastHitter: Seat | null;
  /** True once the ball has crossed the net since `lastHitter` hit it. */
  readonly crossed: boolean;
  /** Hits since the toss. */
  readonly touches: number;
}

export type PointReason = "landed" | "own-half" | "out" | "net" | "serve";

/** How the last point ended; `x`, `y` is where the ball came down. */
export interface PointInfo {
  readonly winner: Seat;
  readonly reason: PointReason;
  readonly x: number;
  readonly y: number;
}

/** `pause`: between points, the ball waits. `rally`: the ball is in play. */
export type VolleyPhase = "pause" | "rally";

export interface VolleyState {
  readonly tick: number;
  readonly phase: VolleyPhase;
  readonly pauseLeft: number;
  readonly server: Seat;
  readonly points: PerSeat<number>;
  /** World frame: seat 1's crab on the bottom half, seat 2's on the top half. */
  readonly crabs: PerSeat<Crab>;
  readonly ball: Ball;
  readonly last: PointInfo | null;
  readonly winner: Seat | "draw" | null;
}

export interface CrabView {
  readonly x: number;
  readonly y: number;
  readonly speed: number;
}

/** Everything is public. Coordinates are in the viewing seat's own frame (its half is at the bottom). */
export interface VolleyView {
  readonly you: Seat;
  readonly tick: number;
  readonly phase: VolleyPhase;
  readonly pauseLeft: number;
  readonly server: Seat;
  readonly points: PerSeat<number>;
  readonly crabs: PerSeat<CrabView>;
  readonly ball: Ball;
  readonly last: PointInfo | null;
  readonly over: boolean;
}
