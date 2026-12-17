import type { Point } from "../../input/geometry";
import type { PerSeat, Seat } from "../../match/seats";

export type DartAction =
  | { readonly type: "aim"; readonly dx: number; readonly dy: number }
  | { readonly type: "release" }
  | { readonly type: "cancel" };

export type DartRing = "bull" | "outer-bull" | "single" | "treble" | "double" | "miss";

/** What a landing point scores. */
export interface Segment {
  readonly ring: DartRing;
  /** The number printed on the sector, or null on the bull rings and off the board. */
  readonly sector: number | null;
  readonly multiplier: number;
  readonly value: number;
}

/** A dart in the board, public to both seats. */
export interface Throw extends Segment {
  readonly seat: Seat;
  /** Dart number from 0 in throwing order. */
  readonly index: number;
  readonly round: number;
  /** 1 to 3 within the turn (1 in sudden death). */
  readonly no: number;
  readonly x: number;
  readonly y: number;
  /** Distance from the centre. */
  readonly dist: number;
  /** The throw took the score below zero: the whole turn is cancelled. */
  readonly bust: boolean;
  /** The throw brought the score to exactly zero. */
  readonly finish: boolean;
  /** Thrown in sudden death: only its distance counts. */
  readonly sudden: boolean;
}

/** The finger of the seat that is aiming. */
export interface Press {
  readonly dx: number;
  readonly dy: number;
  /** Farthest the finger has been from the press point; a drag under the minimum is cancelled. */
  readonly travel: number;
  /** Steps held since the press. */
  readonly held: number;
}

export type DartPhase = "aim" | "beat" | "over";

/** Sudden death: one dart each, closest to the bull wins; equal tries again. */
export interface Sudden {
  readonly attempt: number;
  readonly dist: PerSeat<number | null>;
}

export interface DartState {
  readonly tick: number;
  readonly firstSeat: Seat;
  readonly startScore: number;
  /** Sway phases for every dart, drawn once from the round seed. */
  readonly phases: readonly Point[];
  /** Darts thrown so far (also the index of the dart being aimed). */
  readonly thrown: number;
  readonly round: number;
  readonly turnSeat: Seat;
  /** Darts already thrown this turn, 0 to 2. */
  readonly dartNo: number;
  readonly phase: DartPhase;
  readonly phaseTick: number;
  readonly beatLength: number;
  readonly press: Press | null;
  readonly remaining: PerSeat<number>;
  /** The remaining score of the turn seat when its turn began: a bust returns to it. */
  readonly turnStart: number;
  readonly turnDarts: readonly Throw[];
  readonly throws: readonly Throw[];
  /** Value of the dart that finished each seat, once it has finished. */
  readonly finished: PerSeat<number | null>;
  readonly sudden: Sudden | null;
  readonly winner: Seat | "draw" | null;
}

export interface DartView {
  readonly you: Seat;
  readonly tick: number;
  readonly phase: DartPhase;
  readonly round: number;
  readonly thrower: Seat;
  readonly yourTurn: boolean;
  /** Darts of this turn already thrown, 0 to 2 (0 in sudden death). */
  readonly dartNo: number;
  readonly sudden: boolean;
  readonly remaining: PerSeat<number>;
  /** Points scored so far this turn (what a bust would cost). */
  readonly turnScore: number;
  /** Darts of this turn, a bust crossing them out. */
  readonly turnDarts: readonly Throw[];
  readonly lastThrow: Throw | null;
  readonly finished: PerSeat<number | null>;
  /** Steps since this dart's aim began. */
  readonly turnAge: number;
  /** Your finger offset since the press, and how long you have held; null when you are not pressing. */
  readonly press: Press | null;
  /** Your live sight, sway included; null when it is not your aim. */
  readonly sight: Point | null;
  /** The sight of the seat that is aiming, shown to the waiting seat as a faint ring. */
  readonly rivalSight: Point | null;
  readonly winner: Seat | "draw" | null;
}
