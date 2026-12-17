import type { PerSeat, Seat } from "../../match/seats";

/** A finished swipe in the seat's own frame (up is negative y) and its speed in points a second. */
export interface BagAction {
  readonly type: "swipe";
  readonly dx: number;
  readonly dy: number;
  readonly speed: number;
}

/** A bag on the board, in the world frame. A bag in the hole no longer moves and is counted. */
export interface Bag {
  readonly id: number;
  readonly seat: Seat;
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly hole: boolean;
}

export type TossResult = "board" | "hole" | "short" | "long" | "side" | "lost" | "off";

/** The last throw: where it landed in the world frame (null when it never left the hand). */
export interface Toss {
  readonly seat: Seat;
  readonly result: TossResult;
  readonly x: number | null;
  readonly y: number | null;
}

export interface RoundTally {
  readonly round: number;
  /** Points on the board and in the hole for each seat before the net is taken. */
  readonly gross: PerSeat<number>;
  /** Points added to the totals: the net lead for the leader, 0 for the other. */
  readonly net: PerSeat<number>;
}

export type BagPhase = "aim" | "slide" | "tally" | "over";

export interface BagState {
  readonly tick: number;
  readonly firstSeat: Seat;
  /** 1 to 6, then 7 for the tie-break. */
  readonly round: number;
  readonly bags: readonly Bag[];
  readonly nextId: number;
  readonly thrown: PerSeat<number>;
  /** The seat that throws now (or threw last). */
  readonly turn: Seat;
  readonly phase: BagPhase;
  readonly phaseTick: number;
  readonly totals: PerSeat<number>;
  readonly last: Toss | null;
  readonly lastRound: RoundTally | null;
  readonly winner: Seat | "draw" | null;
}

export interface BagView {
  readonly you: Seat;
  readonly tick: number;
  readonly phase: BagPhase;
  readonly round: number;
  readonly thrower: Seat;
  readonly yourTurn: boolean;
  /** Steps since the aim began (0 outside aim). */
  readonly aimAge: number;
  /** All bags on the board and in the hole, in the world frame (public). */
  readonly bags: readonly Bag[];
  readonly bagsLeft: PerSeat<number>;
  readonly totals: PerSeat<number>;
  readonly last: Toss | null;
  readonly lastRound: RoundTally | null;
  readonly winner: Seat | "draw" | null;
}
