import type { Point } from "../../input/geometry";
import type { PerSeat, Seat } from "../../match/seats";

/**
 * The one action: a finished swipe from the star, in the thrower's own frame. `dx`, `dy` is the
 * swipe vector (up the screen is negative `dy`), `curve` its signed curvature, and `speed` (units
 * per second, optional) lets the core refuse a swipe that was too slow.
 */
export interface SwipeAction {
  readonly type: "swipe";
  readonly dx: number;
  readonly dy: number;
  readonly curve: number;
  readonly speed?: number;
}
export type BambooAction = SwipeAction;

export type Stage = "aim" | "flight" | "return" | "over";

/** A row of canes in one seat's own frame, index 0 at its left. True means standing. */
export type CaneRow = readonly boolean[];

/** What a throw does, a pure function of the swipe. Indices are in the thrower's frame. */
export interface Throw {
  /** Radians from straight up, positive to the right. */
  readonly heading: number;
  /** -1 (bends left) to 1 (bends right). */
  readonly spin: number;
  /** Where the star crosses the rival's row line, x in the thrower's frame. */
  readonly crossX: number;
  readonly out: boolean;
  /** Standing canes cut, as seen in the thrower's frame (the rival's row is mirrored). */
  readonly cut: readonly number[];
}

/** A finished throw, in the thrower's frame. `lost` is a throw the 8 s ran out on. */
export interface ThrowRecord extends Throw {
  readonly seat: Seat;
  readonly lost: boolean;
  readonly path: readonly Point[];
}

export interface BambooState {
  readonly tick: number;
  readonly turn: Seat;
  readonly stage: Stage;
  /** Step at which the stage began. */
  readonly stageTick: number;
  /** Each seat's own row, in its own frame. */
  readonly canes: PerSeat<CaneRow>;
  /** Throws completed, lost ones included. */
  readonly throws: PerSeat<number>;
  /** The cane (own frame) each seat lost last; a drawn pair of throws replays with these. */
  readonly lastLost: PerSeat<number | null>;
  readonly replays: number;
  /** The throw in the air, applied when the star reaches the rival's row line. */
  readonly flight: (Throw & { readonly seat: Seat }) | null;
  readonly last: ThrowRecord | null;
  readonly lastBy: PerSeat<ThrowRecord | null>;
  readonly winner: Seat | null;
  readonly draw: boolean;
}

/** A throw as one seat sees it, everything in that seat's own frame. */
export interface ThrowView {
  readonly byYou: boolean;
  readonly lost: boolean;
  readonly out: boolean;
  readonly heading: number;
  readonly spin: number;
  readonly crossX: number;
  /** Canes cut, as indices in the viewer's frame: the rival's row if you threw, your own if not. */
  readonly cut: readonly number[];
  readonly path: readonly Point[];
}

/** Nothing is hidden: both rows are public. Own frame: own canes at the bottom, rival's at the top. */
export interface BambooView {
  readonly you: Seat;
  readonly turn: Seat;
  readonly yourTurn: boolean;
  readonly stage: Stage;
  readonly tick: number;
  /** Steps since the stage began. */
  readonly stageAge: number;
  /** Throws taken so far this round by both seats. */
  readonly throwNo: number;
  readonly throws: PerSeat<number>;
  readonly replays: number;
  readonly own: CaneRow;
  /** The rival's canes as they stand along the top edge of this seat's half (left to right). */
  readonly targets: CaneRow;
  readonly left: PerSeat<number>;
  /** The star in the viewer's frame: on its rest circle, or flying. */
  readonly star: Point;
  readonly flightProgress: number | null;
  readonly last: ThrowView | null;
  readonly lastOwn: ThrowView | null;
  readonly winner: Seat | null;
  readonly draw: boolean;
}
