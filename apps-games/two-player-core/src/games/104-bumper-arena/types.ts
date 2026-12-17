import type { PerSeat, Seat } from "../../match/seats";

/** A stick in the seat's own frame (up is toward the middle of the deck), or a lifted thumb. */
export type BumperAction =
  | { readonly type: "steer"; readonly x: number; readonly y: number }
  | { readonly type: "release" };

export type BumperEvent = "bump" | "fall";

export interface Cart {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  /** The stick in the world frame, length at most 1. */
  readonly sx: number;
  readonly sy: number;
  /** Steps of no steering left after a hard hit. */
  readonly stun: number;
  /** Steps since the centre left the deck, or null while the cart is on it. */
  readonly fell: number | null;
}

/** Who loses the round; set the moment the first cart leaves the deck or the guard runs out. */
export type Verdict = Seat | "draw";

export interface BumperState {
  readonly tick: number;
  readonly carts: PerSeat<Cart>;
  /** The seat that wins the round once the fall has played out, or "draw". */
  readonly verdict: Verdict | null;
  /** The step the round ends on: the fall plus its drift, or the guard. */
  readonly endsAt: number | null;
  readonly events: readonly BumperEvent[];
}

/** The deck as a rounded rectangle centred at (x, y); half extents. */
export interface Deck {
  readonly x: number;
  readonly y: number;
  readonly hx: number;
  readonly hy: number;
  readonly corner: number;
}

export interface CartView {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly stun: number;
  readonly fallen: boolean;
}

/** One seat's data in its own frame: its cart starts at the bottom, x grows to its right. */
export interface BumperView {
  readonly you: Seat;
  readonly tick: number;
  /** Seconds the round has run. */
  readonly time: number;
  readonly own: CartView;
  readonly rival: CartView;
  readonly deck: Deck;
  readonly ended: boolean;
  readonly events: readonly BumperEvent[];
}
