import type { PerSeat, Seat } from "../../match/seats";

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Mover extends Point {
  readonly vx: number;
  readonly vy: number;
}

/** A finger drags a paddle: `move` sets where it should go (clamped by the core), `release` lets go. */
export type HockeyAction =
  | { readonly type: "move"; readonly x: number; readonly y: number }
  | { readonly type: "release" };

export type HockeyEvent = "paddle" | "wall" | "goal" | "reserve";

export interface PaddleState extends Point {
  /** Where the finger is (world frame, already clamped to the seat's half). */
  readonly tx: number;
  readonly ty: number;
  readonly held: boolean;
}

export interface HockeyState {
  readonly tick: number;
  readonly puck: Mover;
  readonly paddles: PerSeat<PaddleState>;
  /** Steps the puck has lain in a seat's half without that seat's paddle touching it. */
  readonly idle: PerSeat<number>;
  readonly serve: Seat;
  readonly lastTouch: Seat | null;
  readonly scorer: Seat | null;
  /** What happened in the last step, for sound and effects. */
  readonly events: readonly HockeyEvent[];
}

/** One seat's data in its own frame: its goal at the bottom, x growing to its right. */
export interface HockeyView {
  readonly you: Seat;
  readonly tick: number;
  readonly puck: Mover;
  readonly own: Point & { readonly held: boolean };
  readonly rival: Point;
  readonly serve: Seat;
  readonly lastTouch: Seat | null;
  readonly scorer: Seat | null;
  readonly events: readonly HockeyEvent[];
}
