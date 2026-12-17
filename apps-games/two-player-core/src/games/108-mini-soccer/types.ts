import type { PerSeat, Seat } from "../../match/seats";

/** The stick in the seat's own frame (x right, y toward the rival goal), or a lifted thumb. */
export type SoccerAction =
  | { readonly type: "steer"; readonly seat: Seat; readonly x: number; readonly y: number }
  | { readonly type: "release"; readonly seat: Seat };

export type SoccerEvent = "kick" | "wall" | "goal" | "whistle";

export interface Mover {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
}

export interface Team {
  readonly field: Mover;
  readonly keeper: Mover;
  /** The stick in the world frame, length at most 1. */
  readonly sx: number;
  readonly sy: number;
}

export interface SoccerState {
  readonly tick: number;
  readonly ball: Mover;
  readonly teams: PerSeat<Team>;
  readonly goals: PerSeat<number>;
  /** Steps of play left in the 90 s (or in the golden-goal extra time). */
  readonly clock: number;
  readonly overtime: boolean;
  /** Steps left of a goal pause; 0 while the ball is in play. */
  readonly pause: number;
  /** The seat that conceded last (or starts), and gets the first nudge after the pause. */
  readonly receiver: Seat;
  /** The ball's x over the last few steps, oldest first, for the keepers' delay. */
  readonly trail: readonly number[];
  readonly winner: Seat | "draw" | null;
  readonly events: readonly SoccerEvent[];
}

/** One seat's data in its own frame: its goal is at the bottom, x grows to its right. */
export interface SoccerView {
  readonly you: Seat;
  readonly tick: number;
  readonly ball: Mover;
  readonly own: { readonly field: Mover; readonly keeper: Mover };
  readonly rival: { readonly field: Mover; readonly keeper: Mover };
  readonly goals: { readonly own: number; readonly rival: number };
  /** Seconds of play left. */
  readonly timeLeft: number;
  readonly overtime: boolean;
  readonly paused: boolean;
  readonly ended: boolean;
  readonly events: readonly SoccerEvent[];
}
