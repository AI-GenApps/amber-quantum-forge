import type { Point } from "../../input/geometry";
import type { PerSeat, Seat } from "../../match/seats";

/**
 * A blade is in hand (guarding), in flight, stuck in a target or the floor, or dropped after a
 * parry or a clash. Stuck and dropped blades return to the hand when `timer` runs out.
 */
export type BladeMode = "hand" | "flight" | "stuck" | "dropped";

export interface Blade {
  readonly mode: BladeMode;
  /** The tip. */
  readonly x: number;
  readonly y: number;
  /** Unit direction the blade points along (the way it was thrown). */
  readonly dx: number;
  readonly dy: number;
  readonly vx: number;
  readonly vy: number;
  /** Steps until the blade is back in hand (stuck and dropped). */
  readonly timer: number;
}

export interface Hand {
  /** World x of the hand. */
  readonly x: number;
  /** Where the finger wants it, world x; the hand follows at up to 140 units/s. */
  readonly want: number;
}

/**
 * Actions, in the seat's own frame (up is toward the rival's end). `seat`, when given, must be
 * the sender.
 * - `move`: `x` from 0 to 1 along the hand line, from an absolute finger x.
 * - `throw`: the swipe direction (`dx`, `dy`, y down) and its speed in points per second.
 */
export type BladeAction =
  | { readonly type: "move"; readonly seat?: Seat; readonly x: number }
  | {
      readonly type: "throw";
      readonly seat?: Seat;
      readonly dx: number;
      readonly dy: number;
      readonly speed: number;
    };

export interface BladeEvent {
  readonly type: "throw" | "parry" | "hit" | "clash" | "floor";
  /** The seat whose blade it was. */
  readonly seat: Seat;
  /** Points scored by a hit. */
  readonly points?: number;
}

export interface BladeState {
  readonly tick: number;
  readonly hands: PerSeat<Hand>;
  readonly blades: PerSeat<Blade>;
  readonly points: PerSeat<number>;
  readonly throws: PerSeat<number>;
  /** What happened during the last step. */
  readonly events: readonly BladeEvent[];
  readonly winner: Seat | null;
  readonly draw: boolean;
}

export interface BladeView {
  readonly mode: BladeMode;
  readonly tip: Point;
  readonly tail: Point;
  readonly vx: number;
  readonly vy: number;
  readonly timer: number;
}

export interface GuardView {
  readonly x1: number;
  readonly x2: number;
  readonly y: number;
}

/** Everything is public, in the seat's own frame: its end at the bottom. */
export interface BladeSeatView {
  readonly hand: Point;
  /** Where the hand is heading, 0 to 1 along the hand line. */
  readonly want: number;
  readonly blade: BladeView;
  /** The guard, only while the blade is in hand. */
  readonly guard: GuardView | null;
  readonly targets: readonly Point[];
}

export interface BladeTossView {
  readonly you: Seat;
  readonly tick: number;
  /** Steps left on the 120 s guard. */
  readonly left: number;
  readonly points: PerSeat<number>;
  readonly throws: PerSeat<number>;
  readonly me: BladeSeatView;
  readonly rival: BladeSeatView;
  /** True when the blade is in hand and a swipe would throw it. */
  readonly ready: boolean;
  readonly winner: Seat | null;
  readonly draw: boolean;
}
