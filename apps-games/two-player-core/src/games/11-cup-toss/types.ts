import type { PerSeat, Seat } from "../../match/seats";

/** A finished swipe in the seat's own frame (up is negative y) and its speed in points a second. */
export interface CupAction {
  readonly type: "swipe";
  readonly dx: number;
  readonly dy: number;
  readonly speed: number;
}

export interface Cup {
  readonly id: number;
  readonly x: number;
  readonly y: number;
}

/** How a ball ended: dropped into a cup, hit a rim and dropped in, hit a rim and rolled off, hopped on the table, left the table, or was never thrown. */
export type TossKind = "splash" | "rim-in" | "rim-out" | "table" | "off" | "lost";

/** The last ball: where it landed (before any rim deflection) and which cup it took, if any. */
export interface Toss {
  readonly seat: Seat;
  readonly kind: TossKind;
  readonly x: number;
  readonly y: number;
  readonly cup: number | null;
}

export type CupPhase = "aim" | "flight" | "over";

export interface CupState {
  readonly tick: number;
  readonly firstSeat: Seat;
  /** Standing cups of each seat, which are that seat's own targets. */
  readonly cups: PerSeat<readonly Cup[]>;
  /** The seat that throws now (or threw last). */
  readonly turn: Seat;
  /** Balls this turn still to throw, the current one included. */
  readonly ballsLeft: number;
  readonly phase: CupPhase;
  /** Steps since this phase began. */
  readonly phaseTick: number;
  /** Pairs of turns finished in the regular game. */
  readonly pairs: number;
  /** 0 in the regular game, else the one-cup tie-break pair now being played (1 to 3). */
  readonly sudden: number;
  readonly thrown: PerSeat<number>;
  readonly last: Toss | null;
  readonly winner: Seat | "draw" | null;
}

export interface CupView {
  readonly you: Seat;
  readonly tick: number;
  readonly phase: CupPhase;
  readonly thrower: Seat;
  readonly yourTurn: boolean;
  readonly ballsLeft: number;
  /** Steps since the aim began (0 outside aim); a bot waits on it. */
  readonly aimAge: number;
  readonly cups: PerSeat<readonly Cup[]>;
  readonly cupsLeft: PerSeat<number>;
  readonly last: Toss | null;
  readonly pair: number;
  readonly sudden: number;
  readonly winner: Seat | "draw" | null;
}
