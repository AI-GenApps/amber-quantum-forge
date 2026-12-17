import type { PerSeat, Seat } from "../../match/seats";

/**
 * A stick vector in the seat's own frame: x to the right, y toward the middle of the room (up on
 * the seat's screen), each -1 to 1; the core clamps the length to 1. `seat`, when given, must be
 * the sender.
 */
export interface SteerAction {
  readonly type: "steer";
  readonly seat?: Seat;
  readonly x: number;
  readonly y: number;
}

/** The stick released: the actor stops. */
export interface ReleaseAction {
  readonly type: "release";
  readonly seat?: Seat;
}

export type ChaseAction = SteerAction | ReleaseAction;

export interface Vec {
  readonly x: number;
  readonly y: number;
}

/** A position and a velocity in units per second. */
export interface Mover extends Vec {
  readonly vx: number;
  readonly vy: number;
}

export type Role = "robber" | "cop";
export type Phase = "run" | "swap" | "done";

/** What one finished leg gave: who was the robber, the coins taken and whether the cop caught them. */
export interface LegRecord {
  readonly robber: Seat;
  readonly coins: number;
  readonly caught: boolean;
}

/** The full state, in the world frame (y grows downward; the robber starts top left). */
export interface ChaseState {
  /** Steps played since the round began. */
  readonly tick: number;
  readonly phase: Phase;
  readonly leg: 1 | 2;
  /** Steps played in the current leg. */
  readonly legTick: number;
  /** Steps left of the role-swap pause. */
  readonly swapLeft: number;
  readonly robberSeat: Seat;
  readonly robber: Mover;
  readonly cop: Mover;
  /** Direction the cop's flashlight points, in radians. */
  readonly aim: number;
  /** Each seat's stick in the world frame, length 0 to 1. */
  readonly sticks: PerSeat<Vec>;
  readonly coins: readonly Vec[];
  /** Steps until each pending replacement coin appears. */
  readonly respawn: readonly number[];
  /** Where the next coin is read from `sequence`. */
  readonly cursor: number;
  /** The seeded coin spots, read in the same order in both legs. */
  readonly sequence: readonly Vec[];
  /** Coins the robber holds this leg. */
  readonly legCoins: number;
  /** Coins banked per seat. */
  readonly totals: PerSeat<number>;
  readonly legs: readonly LegRecord[];
  readonly result: Seat | "draw" | null;
}

export interface Pair<T> {
  readonly you: T;
  readonly rival: T;
}

export interface ConeView {
  readonly x: number;
  readonly y: number;
  /** Direction in radians in the seat's frame. */
  readonly aim: number;
  readonly half: number;
  readonly length: number;
}

/** What a seat sees, all public, in its own frame: the room turned half a turn for seat 2. */
export interface ChaseView {
  readonly you: Seat;
  readonly tick: number;
  readonly role: Role;
  readonly phase: Phase;
  readonly leg: 1 | 2;
  /** Steps left in this leg (the timer disc). */
  readonly legTicksLeft: number;
  readonly swapLeft: number;
  readonly me: Mover;
  readonly rival: Mover;
  readonly coins: readonly Vec[];
  readonly plants: readonly Vec[];
  readonly cone: ConeView;
  /** Banked coins per seat, plus `legCoins` the robber holds right now. */
  readonly totals: Pair<number>;
  readonly legCoins: number;
  /** The stick this seat holds now, in its own frame. */
  readonly stick: Vec;
  readonly result: Seat | "draw" | null;
}
