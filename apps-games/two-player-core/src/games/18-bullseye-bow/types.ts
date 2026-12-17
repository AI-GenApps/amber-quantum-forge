import type { Point } from "../../input/geometry";
import type { PerSeat, Seat } from "../../match/seats";

export type BullseyeAction =
  | { readonly type: "aim"; readonly dx: number; readonly dy: number }
  | { readonly type: "release" }
  | { readonly type: "cancel" };

/** An arrow stuck in the face, public to both seats. */
export interface StuckArrow {
  readonly seat: Seat;
  /** Shot number, from 0 in firing order. */
  readonly shot: number;
  readonly x: number;
  readonly y: number;
  /** Distance from the centre. */
  readonly dist: number;
  /** Ring points (0 outside the face). */
  readonly points: number;
  /** Fired in sudden death: counts by distance, not into the totals. */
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

export type BullseyePhase = "aim" | "beat" | "over";

export interface BullseyeState {
  readonly tick: number;
  readonly firstSeat: Seat;
  /** One wind per arrow of a seat (six), then one per sudden death round. */
  readonly winds: readonly number[];
  /** Sway phases for every shot, drawn once from the round seed. */
  readonly phases: readonly Point[];
  /** Shot number now (aiming) or just fired (beat). */
  readonly shot: number;
  readonly phase: BullseyePhase;
  /** Steps since this phase began. */
  readonly phaseTick: number;
  /** Steps the result beat lasts. */
  readonly beatLength: number;
  readonly press: Press | null;
  readonly arrows: readonly StuckArrow[];
  readonly totals: PerSeat<number>;
  readonly winner: Seat | "draw" | null;
}

export interface BullseyeView {
  readonly you: Seat;
  readonly tick: number;
  readonly phase: BullseyePhase;
  readonly shot: number;
  /** End 1 to 3, or 0 in sudden death. */
  readonly end: number;
  readonly sudden: boolean;
  readonly shooter: Seat;
  readonly yourTurn: boolean;
  /** Wind for the arrow now: positive blows to the right in the seat's own frame. */
  readonly wind: number;
  readonly arrows: readonly StuckArrow[];
  readonly totals: PerSeat<number>;
  /** Regulation arrows each seat still has to shoot, this one included. */
  readonly arrowsLeft: PerSeat<number>;
  /** Steps since this turn began. */
  readonly turnAge: number;
  /** Your finger offset since the press, and how long you have held; null when you are not pressing. */
  readonly press: Press | null;
  /** Your live sight, sway included; null when it is not your aim. */
  readonly sight: Point | null;
  /** The sight of the seat that is aiming, shown to the waiting seat as a faint ring. */
  readonly rivalSight: Point | null;
  readonly winner: Seat | "draw" | null;
}
