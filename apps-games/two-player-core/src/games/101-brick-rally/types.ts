import type { PerSeat, Seat } from "../../match/seats";

/** A finger drags the paddle: `move` sets its target x (own frame, 0 to 100), `release` lets go. */
export type RallyAction =
  | { readonly type: "move"; readonly x: number }
  | { readonly type: "release" };

export type RallyEvent = "paddle" | "wall" | "brick" | "crack" | "score" | "respawn" | "rebuild";

export interface Ball {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  /** Steps until a missed ball is served again; 0 while it is in play. */
  readonly out: number;
  /** The seat a serving ball heads for. */
  readonly toward: Seat;
  /** Steps since the last serve, counted up to the end of the speed ramp. */
  readonly ramp: number;
}

export interface Brick {
  readonly x: number;
  readonly y: number;
  /** Hits it still takes; 0 means broken. */
  readonly hits: number;
}

export interface PaddleState {
  readonly x: number;
  /** Where the finger is (world frame, already clamped). */
  readonly tx: number;
  readonly held: boolean;
}

export interface RallyState {
  readonly tick: number;
  readonly balls: readonly [Ball, Ball];
  readonly paddles: PerSeat<PaddleState>;
  readonly bricks: readonly Brick[];
  /** Steps until a broken cluster is rebuilt; 0 while any brick stands. */
  readonly rebuildIn: number;
  readonly points: PerSeat<number>;
  readonly winner: Seat | "draw" | null;
  readonly events: readonly RallyEvent[];
}

export interface BallView {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  /** False while a missed ball waits for its serve. */
  readonly live: boolean;
}

/** One seat's data in its own frame: its paddle at the bottom, x growing to its right. */
export interface RallyView {
  readonly you: Seat;
  readonly tick: number;
  readonly own: { readonly x: number; readonly held: boolean };
  readonly rival: { readonly x: number };
  readonly balls: readonly BallView[];
  readonly bricks: readonly Brick[];
  readonly points: { readonly own: number; readonly rival: number };
  readonly target: number;
  readonly ended: boolean;
  readonly events: readonly RallyEvent[];
}
