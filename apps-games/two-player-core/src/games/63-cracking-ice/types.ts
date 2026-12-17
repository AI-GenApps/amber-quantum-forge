import type { PerSeat, Seat } from "../../match/seats";

/**
 * `steer`: the stick in the seat's own frame, x to the right and y toward the far side of the
 * floor (up on the seat's own screen), each -1 to 1; the core clamps the length to 1.
 * `release`: the stick is let go and the character slows to a stop.
 */
export type IceAction =
  | { readonly type: "steer"; readonly x: number; readonly y: number }
  | { readonly type: "release" };

export interface Skater {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  /** Target velocity set by the stick (world frame). */
  readonly tvx: number;
  readonly tvy: number;
  /** True once the character stood on a broken tile. */
  readonly fallen: boolean;
}

export interface IceState {
  readonly tick: number;
  /** World frame, row-major from the top-left: `WHOLE`, `BROKEN` or the steps left on a crack. */
  readonly tiles: readonly number[];
  readonly skaters: PerSeat<Skater>;
  readonly winner: Seat | "draw" | null;
}

export interface SkaterView {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly fallen: boolean;
}

/** Everything is public. Positions and tiles are in the viewing seat's own frame (its start is at the bottom). */
export interface IceView {
  readonly you: Seat;
  readonly tick: number;
  readonly over: boolean;
  readonly skaters: PerSeat<SkaterView>;
  readonly tiles: readonly number[];
  /** Whole and cracked tiles each seat can still walk to. */
  readonly reach: PerSeat<number>;
}
