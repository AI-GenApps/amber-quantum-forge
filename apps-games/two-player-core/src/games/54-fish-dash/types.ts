import type { PerSeat, Seat } from "../../match/seats";

/**
 * The only input: the x position the fish swims toward, in the seat's own lane frame
 * (0 left edge to 100 right edge; the core clamps it). The fish keeps the last target.
 * `seat`, when given, must be the seat that submits it.
 */
export interface SteerAction {
  readonly type: "steer";
  readonly seat?: Seat;
  readonly x: number;
}

/** A coral block across the lane, from `x0` to `x1`. */
export interface Block {
  readonly x0: number;
  readonly x1: number;
}

/** A stretch of open water, from `a` to `b`. */
export interface Span {
  readonly a: number;
  readonly b: number;
}

/** One row of coral at lane distance `y`; the same rows for both seats. */
export interface Row {
  readonly id: number;
  readonly y: number;
  readonly blocks: readonly Block[];
  /** The water between the blocks, at least 30 units wide somewhere. */
  readonly free: readonly Span[];
}

export interface Fish {
  readonly x: number;
  readonly target: number;
  /** Steps of stun left. */
  readonly stun: number;
  /** Distance between the fish and the wall of chasers. */
  readonly gap: number;
  /** Lane units swum. */
  readonly distance: number;
  readonly hits: number;
  /** The last row that stunned the fish; a row stuns at most once. */
  readonly lastHit: number;
  /** Index of the first row not yet behind the fish. */
  readonly cursor: number;
  readonly caughtAt: number | null;
}

export interface FishState {
  /** Steps played in this round. */
  readonly tick: number;
  readonly rows: readonly Row[];
  readonly fish: PerSeat<Fish>;
  /** The round winner, "draw", or null while the swim goes on. */
  readonly result: Seat | "draw" | null;
}

export interface RowView {
  readonly id: number;
  /** Lane units from the fish to the row (negative once the fish is past its centre). */
  readonly ahead: number;
  readonly blocks: readonly Block[];
  readonly free: readonly Span[];
}

export interface RivalView {
  readonly distance: number;
  readonly gap: number;
  readonly alive: boolean;
}

/** What a seat sees: its own lane, and the rival's distance, gap and alive flag (public). */
export interface FishView {
  readonly you: Seat;
  readonly tick: number;
  readonly x: number;
  readonly target: number;
  readonly stun: number;
  readonly gap: number;
  readonly distance: number;
  readonly hits: number;
  readonly alive: boolean;
  /** Speed of the wall of chasers now, in units per second. */
  readonly wallSpeed: number;
  /** The next coral rows ahead, nearest first. */
  readonly rows: readonly RowView[];
  readonly rival: RivalView;
  readonly result: Seat | "draw" | null;
}
