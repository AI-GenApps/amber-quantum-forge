import type { PerSeat, Seat } from "../../match/seats";

/** The only input: drop the sliding block now. */
export interface DropAction {
  readonly type: "drop";
}

/** How the last drop of a seat landed. */
export type LandKind = "perfect" | "trim" | "miss";

export interface Pad {
  /** Block centre in pt from the middle of the slide range; positive is the seat's right. */
  readonly x: number;
  /** Slide direction, 1 toward the seat's right, -1 toward its left. */
  readonly dir: -1 | 1;
  /** Width of the tower top, and of the block that slides above it. */
  readonly w: number;
  /** Centre of the tower top. */
  readonly topX: number;
  /** Blocks stacked on the current tower. */
  readonly height: number;
  /** Blocks landed in the round (raises the slide speed). */
  readonly landed: number;
  /** Drops accepted in the round. */
  readonly drops: number;
  /** Times the block turned round at an end of the slide range. */
  readonly bounces: number;
  readonly points: number;
  /** Drops are refused until this step (the hop beat or the stun). */
  readonly busyUntil: number;
  /** The last drop, for the view's effects (flash, puff). */
  readonly last: { readonly kind: LandKind; readonly at: number } | null;
}

export interface HopState {
  readonly tick: number;
  readonly pads: PerSeat<Pad>;
  readonly result: Seat | "draw" | null;
}

/** What a seat knows about one pad. Both pads are public. */
export interface PadView extends Pad {
  /** Slide speed in pt per second. */
  readonly speed: number;
  /** True when a drop is accepted now. */
  readonly ready: boolean;
}

export interface HopView {
  readonly you: Seat;
  readonly tick: number;
  /** Steps left in the round. */
  readonly left: number;
  readonly pads: PerSeat<PadView>;
  readonly result: Seat | "draw" | null;
}
