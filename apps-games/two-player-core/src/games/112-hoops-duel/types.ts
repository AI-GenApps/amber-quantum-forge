import type { PerSeat, Seat } from "../../match/seats";

/**
 * A stick vector in the seat's own frame: x to the right, y toward the far hoop (up on the seat's
 * screen), each -1 to 1; the core clamps the length to 1. The shell's joystick reports screen y
 * (down is positive), so it sends `y: -stick.y`. `seat`, when given, must be the sender.
 */
export interface SteerAction {
  readonly type: "steer";
  readonly seat?: Seat;
  readonly x: number;
  readonly y: number;
}

/** The thumb lifted: the stick is released and a seat that carries the ball shoots it. */
export interface ReleaseAction {
  readonly type: "release";
  readonly seat?: Seat;
}

export type HoopsAction = SteerAction | ReleaseAction;

export interface Player {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  /** The stick in the court frame (length 0 to 1). */
  readonly sx: number;
  readonly sy: number;
}

export interface Ball {
  readonly x: number;
  readonly y: number;
  /** Height above the floor. */
  readonly z: number;
  readonly vx: number;
  readonly vy: number;
  readonly vz: number;
  /** The seat that carries it, else null. */
  readonly holder: Seat | null;
  /** Steps the holder has carried it. */
  readonly held: number;
  /** The seat that last shot it, else null. */
  readonly shooter: Seat | null;
  /** Steps since that shot. */
  readonly shotAge: number;
  /** True from a shot until its first bounce or board or rim contact: nobody can touch it. */
  readonly inFlight: boolean;
}

export interface Basket {
  readonly scorer: Seat;
  readonly x: number;
  readonly y: number;
}

/** `play`: the ball is live. `pause`: after a basket, until the next serve. */
export type HoopsPhase = "play" | "pause";

export interface HoopsState {
  readonly tick: number;
  readonly phase: HoopsPhase;
  readonly pauseLeft: number;
  readonly baskets: PerSeat<number>;
  /** Court frame: seat 1 on the bottom half, seat 2 on the top half. */
  readonly players: PerSeat<Player>;
  readonly ball: Ball;
  /** The seat that serves after the pause (the one that conceded). */
  readonly server: Seat;
  readonly last: Basket | null;
  readonly winner: Seat | "draw" | null;
}

export interface PlayerView {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly carrying: boolean;
}

/** Everything is public. Coordinates are in the viewing seat's frame: its half at the bottom, its target hoop at the top. */
export interface HoopsView {
  readonly you: Seat;
  readonly tick: number;
  readonly phase: HoopsPhase;
  readonly pauseLeft: number;
  readonly baskets: PerSeat<number>;
  readonly me: PlayerView;
  readonly rival: PlayerView;
  readonly ball: Ball;
  /** Steps left on the shot clock when this seat carries the ball, else 0. */
  readonly shotLeft: number;
  readonly last: Basket | null;
  readonly over: boolean;
  readonly winner: Seat | "draw" | null;
}
