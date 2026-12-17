import type { PerSeat, Seat } from "../../match/seats";

/**
 * A stick vector in the seat's own frame: x to the right, y toward the middle of the pool (up on
 * the seat's screen), each -1 to 1; the core clamps the length to 1. `seat`, when given, must be
 * the sender.
 */
export interface SteerAction {
  readonly type: "steer";
  readonly seat?: Seat;
  readonly x: number;
  readonly y: number;
}

/** The stick released: the target velocity is zero. */
export interface ReleaseAction {
  readonly type: "release";
  readonly seat?: Seat;
}

/** One tap: a burst of speed along the swimmer's heading (ignored while the dash is cooling down). */
export interface DashAction {
  readonly type: "dash";
  readonly seat?: Seat;
}

export type BallAction = SteerAction | ReleaseAction | DashAction;

export interface Vec {
  readonly x: number;
  readonly y: number;
}

export interface Mover extends Vec {
  readonly vx: number;
  readonly vy: number;
}

export interface Swimmer extends Mover {
  /** The stick in the world frame, length 0 to 1. */
  readonly stick: Vec;
  /** Steps of dash left, and the unit heading the dash follows. */
  readonly dashLeft: number;
  readonly dashHeading: Vec;
  /** Steps until the next dash is allowed. */
  readonly cooldown: number;
}

export type BallEvent = "hit" | "wall" | "dash" | "goal";

/** The full state, in the world frame. */
export interface BallState {
  /** Steps played since the round began. */
  readonly tick: number;
  readonly ball: Mover;
  readonly swimmers: PerSeat<Swimmer>;
  /** The nudge the ball gets at `NUDGE_TICK`, as a velocity. */
  readonly nudge: Vec;
  /** The seat that scored, "draw" for a drawn clock, null while the round runs. */
  readonly result: Seat | "draw" | null;
  /** What happened in the last step, for sound and effects. */
  readonly events: readonly BallEvent[];
}

export interface SwimmerView extends Mover {
  /** Steps of dash left. */
  readonly dash: number;
  /** Steps until the next dash is allowed. */
  readonly cooldown: number;
}

/** What a seat sees, all public, in its own frame: its end at the bottom, the pool turned for seat 2. */
export interface BallView {
  readonly you: Seat;
  readonly tick: number;
  /** Steps left on the round clock. */
  readonly clockLeft: number;
  readonly me: SwimmerView;
  readonly rival: SwimmerView;
  readonly ball: Mover;
  /** The stick this seat holds, in its own frame. */
  readonly stick: Vec;
  readonly events: readonly BallEvent[];
  readonly result: Seat | "draw" | null;
}
