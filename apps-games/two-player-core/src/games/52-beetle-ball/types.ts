import type { PerSeat, Seat } from "../../match/seats";

/**
 * A stick vector in the seat's own frame: x to the right, y toward the middle of the arena (up on
 * the seat's screen), each -1 to 1; the core clamps the length to 1. The shell's joystick reports
 * screen y (down is positive), so it sends `y: -stick.y`. `seat`, when given, must be the sender.
 */
export interface SteerAction {
  readonly type: "steer";
  readonly seat?: Seat;
  readonly x: number;
  readonly y: number;
}

/** The stick released: the target velocity is zero and the beetle coasts to a stop. */
export interface ReleaseAction {
  readonly type: "release";
  readonly seat?: Seat;
}

export type BeetleAction = SteerAction | ReleaseAction;

export interface Vec {
  readonly x: number;
  readonly y: number;
}

/** A position and a velocity (units, units per second). */
export interface Mover extends Vec {
  readonly vx: number;
  readonly vy: number;
}

export interface Beetle extends Mover {
  /** Steps left scared by a mite: no steering. */
  readonly stun: number;
}

export interface BeetleState {
  /** Steps played in this round. */
  readonly tick: number;
  readonly ball: Mover;
  readonly beetles: PerSeat<Beetle>;
  /** Each seat's stick in the arena frame (length 0 to 1). */
  readonly sticks: PerSeat<Vec>;
  /** The seeded nudge the ball gets at the start of play, in units per second. */
  readonly nudge: Vec;
  /** The seat that scored, "draw" for a drawn replay, or null while the round runs. */
  readonly result: Seat | "draw" | null;
}

/** What a seat sees, all public. Everything is in the seat's own frame: its base at the bottom. */
export interface BeetleView {
  readonly you: Seat;
  readonly tick: number;
  /** Steps left on the round clock. */
  readonly left: number;
  readonly me: Beetle;
  readonly rival: Beetle;
  readonly ball: Mover;
  readonly mites: readonly Vec[];
  /** The stick this seat holds now, in its own frame as sent. */
  readonly stick: Vec;
  readonly result: Seat | "draw" | null;
}
