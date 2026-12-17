import type { PerSeat, Seat } from "../../match/seats";

export interface Vec {
  readonly x: number;
  readonly y: number;
}

/** The thumb on the seat's stick (the seat's own frame: x right, y toward the far side) or lifted. */
export type IceAction =
  | { readonly type: "steer"; readonly seat: Seat; readonly x: number; readonly y: number }
  | { readonly type: "release"; readonly seat: Seat };

export type IceEventKind = "fish" | "fall" | "respawn" | "bump";

export interface IceEvent {
  readonly kind: IceEventKind;
  /** The seat the event is about (for a bump, seat 1). */
  readonly seat: Seat;
}

export interface Bird extends Vec {
  readonly vx: number;
  readonly vy: number;
  /** The stick in the seat's own frame. */
  readonly stick: Vec;
  /** True while the finger is down (walking); false while it slides. */
  readonly held: boolean;
  /** Steps left out of play after a fall (0 when playing). */
  readonly out: number;
  /** Steps left of immunity to the hole after a respawn. */
  readonly immune: number;
}

export interface IceState {
  readonly tick: number;
  readonly birds: PerSeat<Bird>;
  readonly fish: readonly Vec[];
  /** Steps left until each fish waiting to appear shows up. */
  readonly pending: readonly number[];
  readonly count: PerSeat<number>;
  readonly target: number;
  readonly winner: Seat | "draw" | null;
  readonly events: readonly IceEvent[];
}

export interface BirdView extends Vec {
  readonly vx: number;
  readonly vy: number;
  readonly held: boolean;
  readonly out: number;
  readonly immune: number;
}

/** One seat's data in its own frame: own bird at the bottom half, the hole in the middle. */
export interface IceView {
  readonly you: Seat;
  readonly tick: number;
  readonly own: BirdView & { readonly stick: Vec };
  readonly rival: BirdView;
  readonly fish: readonly Vec[];
  readonly hole: { readonly x: number; readonly y: number; readonly r: number };
  readonly count: { readonly own: number; readonly rival: number };
  readonly target: number;
  readonly winner: Seat | "draw" | null;
  readonly events: readonly IceEvent[];
}
