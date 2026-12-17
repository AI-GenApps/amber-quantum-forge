import type { PerSeat, Seat } from "../../match/seats";

/** A roll: where the ball starts, the finished swipe, its curvature and its speed, in the seat frame. */
export interface RollAction {
  readonly type: "roll";
  /** Start x along the foul line, clamped to the playing width. 0 is the middle of the lane. */
  readonly x: number;
  /** The swipe vector in points; "up" is negative y. */
  readonly dx: number;
  readonly dy: number;
  /** Signed curvature of the swipe, clamped -1 to 1. */
  readonly curve: number;
  /** Swipe speed in points per second. */
  readonly speed: number;
}

export type BowlAction = RollAction;

/** The ball's launch, decoded from a roll action. */
export interface RollParams {
  readonly x: number;
  /** Radians from straight ahead, positive to the right. */
  readonly heading: number;
  /** -1 to 1; the path bends by `HOOK_SHIFT` times this by the deck. */
  readonly hook: number;
  /** Units per second along the lane. */
  readonly speed: number;
  /** The ball is already in the gutter (the roll ran out of time). */
  readonly gutter: boolean;
}

export interface Pin {
  /** Slot number, 0 for the head pin. */
  readonly slot: number;
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  /** On the lane when the roll began. */
  readonly present: boolean;
  /** Moved or hit hard enough to count as down. */
  readonly down: boolean;
}

export interface Ball {
  readonly x: number;
  readonly y: number;
  /** Units per second. */
  readonly vx: number;
  readonly vy: number;
  /** True once the ball has left its path and moves as a free body. */
  readonly free: boolean;
  readonly params: RollParams;
  /** Steps since the roll began. */
  readonly age: number;
  /** 0 on the lane, -1 or 1 once in the left or right gutter. */
  readonly gutter: -1 | 0 | 1;
}

/** One roll in flight: the pins of the lane and the ball. */
export interface RollSim {
  readonly pins: readonly Pin[];
  /** Null once the ball has left the deck. */
  readonly ball: Ball | null;
  /** Steps since the ball left the deck, or -1 while it is still rolling. */
  readonly passed: number;
  /** The ball ran into a gutter at some point. */
  readonly gutter: boolean;
}

export type BowlStage = "aim" | "roll" | "beat" | "over";

export interface RollRecord {
  readonly seat: Seat;
  /** Pins this roll knocked down. */
  readonly pins: number;
  readonly strike: boolean;
  readonly spare: boolean;
  readonly gutter: boolean;
}

export type FrameMark = "strike" | "spare" | "open" | "pending";

/** One box of the scoreboard. */
export interface FrameCard {
  /** Pins of each roll thrown so far in this frame. */
  readonly rolls: readonly number[];
  readonly mark: FrameMark;
  /** Running total through this frame, or null while its bonus rolls are still to come. */
  readonly total: number | null;
}

export interface RollOff {
  /** 1 to 3. */
  readonly attempt: number;
  /** Pins each seat knocked down this attempt, null before it rolls. */
  readonly pins: PerSeat<number | null>;
}

export interface BowlState {
  readonly tick: number;
  readonly firstSeat: Seat;
  readonly stage: BowlStage;
  /** Steps since this stage began. */
  readonly stageTick: number;
  /** The seat rolling now (or that just rolled, during the beat). */
  readonly seat: Seat;
  /** Regulation rolls of each seat, in order (pins knocked down per roll). */
  readonly rolls: PerSeat<readonly number[]>;
  /** The pins standing on each seat's lane between rolls. */
  readonly standing: PerSeat<readonly boolean[]>;
  readonly sim: RollSim | null;
  readonly rollOff: RollOff | null;
  /** The roll just finished, shown during the beat. */
  readonly last: RollRecord | null;
  /** Rolls started so far; a new number for every roll. */
  readonly rollSeq: number;
  readonly winner: Seat | "draw" | null;
}

export interface PinView {
  readonly slot: number;
  readonly x: number;
  readonly y: number;
  readonly standing: boolean;
}

export interface BowlView {
  readonly you: Seat;
  readonly tick: number;
  readonly stage: BowlStage;
  readonly turnSeat: Seat;
  readonly yourTurn: boolean;
  /** Frame 1 to 4, or 0 in the roll-off. */
  readonly frame: number;
  /** Roll 1 to 3 within the frame. */
  readonly rollNo: number;
  /** Roll-off attempt 1 to 3, or 0 outside the roll-off. */
  readonly attempt: number;
  /** Pins standing on each seat's lane between rolls. */
  readonly standing: PerSeat<readonly boolean[]>;
  /** The lane of the seat rolling, with live pin positions while the ball runs; null in the roll-off wait. */
  readonly pins: readonly PinView[];
  readonly ball: { readonly x: number; readonly y: number } | null;
  readonly cards: PerSeat<readonly FrameCard[]>;
  readonly totals: PerSeat<number>;
  readonly last: RollRecord | null;
  /** Steps since this roll's aim began. */
  readonly aimAge: number;
  /** A new number for every roll. */
  readonly rollSeq: number;
  readonly rollOffPins: PerSeat<number | null> | null;
  readonly winner: Seat | "draw" | null;
}
