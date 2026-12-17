import type { PerSeat, Seat } from "../../match/seats";

export type FlipSide = "left" | "right";

/** One finger change on one flipper. `side` is in the seat's own frame. */
export interface PinballAction {
  readonly type: "flip";
  readonly seat: Seat;
  readonly side: FlipSide;
  readonly down: boolean;
}

export interface Ball {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
}

export interface FlipperState {
  /** 0 resting, 1 fully raised. */
  readonly lift: number;
  /** The finger is on the flipper's zone. */
  readonly down: boolean;
  /** Steps the finger has held it up. */
  readonly held: number;
  /** Dropped by the hold limit; stays down until the finger lifts. */
  readonly locked: boolean;
}

export type FlipperPair = Readonly<Record<FlipSide, FlipperState>>;

export type PinballEvent = "wall" | "post" | "flipper" | "drain" | "serve";

export interface PinballState {
  readonly tick: number;
  readonly ball: Ball;
  readonly flippers: PerSeat<FlipperPair>;
  /** Drain points: the other seat scores when the ball drains at a seat's end. */
  readonly points: PerSeat<number>;
  /** Steps left before the waiting ball is served; 0 while the ball is in play. */
  readonly pause: number;
  /** The velocity the ball takes when the pause ends. */
  readonly serve: { readonly vx: number; readonly vy: number };
  /** Steps since each post was last hit, or null when it is dark. */
  readonly lit: readonly (number | null)[];
  readonly winner: Seat | "draw" | null;
  readonly events: readonly PinballEvent[];
}

export interface FlipperView {
  readonly lift: number;
  readonly down: boolean;
  /** Pivot and tip in the viewer's frame. */
  readonly pivot: { readonly x: number; readonly y: number };
  readonly tip: { readonly x: number; readonly y: number };
}

/** One seat's data in its own frame: its drain is at the bottom, x grows to its right. */
export interface PinballView {
  readonly you: Seat;
  readonly tick: number;
  readonly ball: Ball;
  /** True while the ball waits for the serve. */
  readonly waiting: boolean;
  readonly pause: number;
  readonly own: Readonly<Record<FlipSide, FlipperView>>;
  readonly rival: Readonly<Record<FlipSide, FlipperView>>;
  readonly points: { readonly own: number; readonly rival: number };
  readonly lit: readonly (number | null)[];
  readonly ended: boolean;
  readonly events: readonly PinballEvent[];
}
