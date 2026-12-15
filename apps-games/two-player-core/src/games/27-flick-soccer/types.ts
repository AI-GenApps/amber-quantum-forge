import type { PerSeat, Seat } from "../../match/seats";

/**
 * `aim`: hold the pull on one of the seat's own discs (index 0 to 4). `dx`, `dy` is how far the
 * finger sits from the disc in the seat's own frame (x right, y down); the disc flies the opposite
 * way. `release`: let go, which launches a pull of 8 units or more. `cancel`: drop the pull.
 */
export type FlickAction =
  | { readonly type: "aim"; readonly disc: number; readonly dx: number; readonly dy: number }
  | { readonly type: "release" }
  | { readonly type: "cancel" };

export interface Piece {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
}

/** Seat 1's discs defend the bottom goal (`low`), seat 2's the top goal (`high`). World frame. */
export interface Layout {
  readonly low: readonly Piece[];
  readonly high: readonly Piece[];
  readonly ball: Piece;
}

export interface Pull {
  readonly disc: number;
  readonly dx: number;
  readonly dy: number;
}

/** `aim` the seat to move holds a pull, `slide` everything runs, `beat` a short rest, `over` decided. */
export type FlickPhase = "aim" | "slide" | "beat" | "over";

export interface LastFlick {
  readonly seat: Seat;
  readonly disc: number;
  readonly power: number;
}

export interface FlickState {
  readonly tick: number;
  readonly phase: FlickPhase;
  readonly phaseTicks: number;
  readonly turn: Seat;
  readonly layout: Layout;
  readonly goals: PerSeat<number>;
  readonly flicks: PerSeat<number>;
  /** The pull being held, in the seat frame of `turn`. */
  readonly pull: Pull | null;
  /** True when the current flick is in the sudden-death extra time. */
  readonly extra: boolean;
  /** The seat that scored with the current flick, until the pitch is reset. */
  readonly scored: Seat | null;
  readonly lastFlick: LastFlick | null;
  readonly winner: Seat | "draw" | null;
}

export interface PieceView {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
}

/** Everything is public. Positions and velocities are in the viewing seat's frame: its goal is at the bottom. */
export interface FlickView {
  readonly you: Seat;
  readonly tick: number;
  readonly phase: FlickPhase;
  readonly phaseTicks: number;
  readonly turn: Seat;
  readonly myTurn: boolean;
  /** Steps left to aim before the turn is skipped; 0 outside the aim phase. */
  readonly aimLeft: number;
  readonly me: readonly PieceView[];
  readonly rival: readonly PieceView[];
  readonly ball: PieceView;
  readonly goals: PerSeat<number>;
  readonly flicks: PerSeat<number>;
  readonly extra: boolean;
  readonly scored: Seat | null;
  /** The pull held by the seat to move, in its own frame; only the seat that holds it sees it. */
  readonly pull: Pull | null;
  readonly lastFlick: LastFlick | null;
  readonly over: boolean;
  readonly winner: Seat | "draw" | null;
}
