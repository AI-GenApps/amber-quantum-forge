import type { PerSeat, Seat } from "../../match/seats";

export interface Vec {
  readonly x: number;
  readonly y: number;
}

/** A thumb on the seat's stick (the seat's own frame: x right, y toward the far side) or lifted. */
export type SpinnerAction =
  | { readonly type: "steer"; readonly seat: Seat; readonly x: number; readonly y: number }
  | { readonly type: "release"; readonly seat: Seat };

export type SpinnerEvent = "bump" | "fall";

/** One spinner in the world frame. `stick` is the stick vector in the seat's own frame. */
export interface Spinner {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly stick: Vec;
}

export interface SpinnerState {
  readonly tick: number;
  readonly spinners: PerSeat<Spinner>;
  /** Current bowl radius (shrinks during the squeeze). */
  readonly radius: number;
  /** The seats whose spinner has left the bowl. */
  readonly fallen: PerSeat<boolean>;
  readonly winner: Seat | "draw" | null;
  /** What happened in the last step, for sound and effects. */
  readonly events: readonly SpinnerEvent[];
}

export interface SpinnerBody extends Vec {
  readonly vx: number;
  readonly vy: number;
}

/** One seat's data in its own frame: own spinner at the bottom, rival toward the top. */
export interface SpinnerView {
  readonly you: Seat;
  readonly tick: number;
  readonly radius: number;
  readonly own: SpinnerBody & { readonly stick: Vec };
  readonly rival: SpinnerBody;
  readonly winner: Seat | "draw" | null;
  readonly events: readonly SpinnerEvent[];
}
