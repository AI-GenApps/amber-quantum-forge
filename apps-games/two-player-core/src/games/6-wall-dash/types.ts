import type { GridState } from "../../kits/grid";
import type { PerSeat, Seat } from "../../match/seats";

/** Board of 7 by 7 cells; walls sit on the 6 by 6 grid corners between them. */
export const SIZE = 7;
export const CELLS = SIZE * SIZE;
export const ANCHORS = SIZE - 1;
export const WALLS_PER_SEAT = 7;
/** A round that runs this many turns per seat is decided by the shorter route. */
export const STALL_TURNS = 60;
/** Route length of a pawn that can no longer reach its goal row. */
export const UNREACHABLE = 99;

/** A flat wall lies between two rows of cells, an upright wall between two columns. */
export type Orient = "flat" | "upright";

export interface MoveAction {
  readonly kind: "move";
  /** Destination cell, 0 to 48, row-major from the top-left of the shared board frame. */
  readonly to: number;
}

export interface WallAction {
  readonly kind: "wall";
  readonly orient: Orient;
  /** Anchor corner 0 to 5: the corner at the bottom-right of cell (row, col). */
  readonly row: number;
  readonly col: number;
}

export type WallDashAction = MoveAction | WallAction;

export interface WallPlacement {
  readonly orient: Orient;
  readonly row: number;
  readonly col: number;
  /** Who placed it, for the colour of the bar. */
  readonly seat: Seat;
}

export type EndReason = "goal" | "stall";

export interface WallDashState extends GridState {
  /** Cell index of each pawn. Seat 1 starts bottom-middle and runs to row 0, seat 2 the reverse. */
  readonly pawns: PerSeat<number>;
  /** Walls in placement order. The array is replaced (never changed) when a wall is added. */
  readonly walls: readonly WallPlacement[];
  readonly wallsLeft: PerSeat<number>;
  /** Turns taken per seat, for the stall guard. */
  readonly turns: PerSeat<number>;
  readonly winner: Seat | "draw" | null;
  readonly endedBy: EndReason | null;
  /** The last action and who took it, for the slide-in animation. */
  readonly last: { readonly seat: Seat; readonly action: WallDashAction } | null;
}
