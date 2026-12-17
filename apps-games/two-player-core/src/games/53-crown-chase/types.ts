import type { PerSeat, Seat } from "../../match/seats";

/**
 * A stick vector in the seat's own frame: x to the right, y toward the middle of the yard (up on
 * the seat's screen), each -1 to 1; the core clamps the length to 1. The shell's joystick reports
 * screen y (down is positive), so it sends `y: -stick.y`. `seat`, when given, must be the sender.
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

export type CrownAction = SteerAction | ReleaseAction;

export interface Vec {
  readonly x: number;
  readonly y: number;
}

/** A round bush (`size` is its radius) or a square box (`size` is its half side). */
export interface Obstacle {
  readonly kind: "bush" | "box";
  readonly x: number;
  readonly y: number;
  readonly size: number;
}

/** A runner's position and velocity (units, units per second), in the world or a seat frame. */
export interface Mover {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
}

export interface CrownState {
  /** Steps played in this round. */
  readonly tick: number;
  readonly obstacles: readonly Obstacle[];
  readonly runners: PerSeat<Mover>;
  /** Each seat's stick in the world frame (length 0 to 1). */
  readonly sticks: PerSeat<Vec>;
  /** The seat that holds the crown, or null while it lies on the ground. */
  readonly holder: Seat | null;
  /** Steps of hold time banked this round. */
  readonly banked: PerSeat<number>;
  /** Steps left in which this seat cannot lose the crown. */
  readonly immune: PerSeat<number>;
  /** Steps left in which this seat cannot steal the crown. */
  readonly lockout: PerSeat<number>;
  /** The seat that wins a tie for the crown on the ground. */
  readonly firstSeat: Seat;
  /** The round winner, "draw", or null while it runs. */
  readonly result: Seat | "draw" | null;
}

export interface Pair<T> {
  readonly you: T;
  readonly rival: T;
}

/**
 * What a seat sees, all public. Positions and velocities are in the seat's own frame: the yard
 * turned half a turn for seat 2, so the seat starts at the bottom and the rival at the top.
 */
export interface CrownView {
  readonly you: Seat;
  readonly tick: number;
  readonly me: Mover;
  readonly rival: Mover;
  /** The crown's position, and who holds it. */
  readonly crown: Vec & { readonly holder: "you" | "rival" | null };
  readonly obstacles: readonly Obstacle[];
  readonly immune: Pair<number>;
  readonly lockout: Pair<number>;
  /** Hold time banked by each seat, in steps. */
  readonly banked: Pair<number>;
  /** The stick this seat holds now, in its own frame as sent. */
  readonly stick: Vec;
  readonly result: Seat | "draw" | null;
}
