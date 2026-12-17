import type { PerSeat, Seat } from "../../match/seats";

/** Each seat has an 8 by 8 grid; cell index is `row * 8 + col`, row 0 at the top of the seat's own grid. */
export const GRID = 8;
export const CELLS = GRID * GRID;
/** The fleet: four ships of these lengths (12 cells in all). */
export const FLEET_LENGTHS: readonly number[] = [4, 3, 3, 2];

export interface Ship {
  /** Row and column of the ship's first cell (its top or left end). */
  readonly row: number;
  readonly col: number;
  readonly length: number;
  /** True when the ship lies along a row (extends to the right), false along a column (extends down). */
  readonly horizontal: boolean;
}

/** Placement: the whole fleet in one action. */
export interface FleetAction {
  readonly kind: "fleet";
  readonly ships: readonly Ship[];
}

/** Shooting: one cell of the rival's grid. */
export interface FireAction {
  readonly kind: "fire";
  readonly cell: number;
}

export type FleetHuntAction = FleetAction | FireAction;

export type ShotResult = "miss" | "hit" | "sunk";

export interface Shot {
  readonly cell: number;
  readonly result: ShotResult;
}

export type Phase = "placement" | "shooting";

export interface FleetHuntState {
  /** The seat that acts now: the seat placing, or the seat firing. */
  readonly turn: Seat;
  readonly phase: Phase;
  /** Each seat's secret fleet, null until it has placed. Never shown to the rival. */
  readonly fleets: PerSeat<readonly Ship[] | null>;
  /** Shots each seat has fired at the rival's grid, in order, with their results. */
  readonly shots: PerSeat<readonly Shot[]>;
  readonly winner: Seat | null;
  /** The last shot and who fired it, for the result banner. */
  readonly last: { readonly seat: Seat; readonly shot: Shot } | null;
}

/** What one seat may see: its own fleet, every shot on both grids, and the rival ships it has sunk. */
export interface FleetHuntView {
  readonly you: Seat;
  readonly turn: Seat;
  readonly phase: Phase;
  readonly winner: Seat | null;
  /** Whether each seat has placed its fleet (the fleets themselves stay hidden). */
  readonly placed: PerSeat<boolean>;
  /** Your own fleet, once placed. */
  readonly fleet: readonly Ship[] | null;
  /** The rival's shots at your grid, with the answer each got. */
  readonly incoming: readonly Shot[];
  /** Your shots at the rival's grid, with the answer each got. */
  readonly shots: readonly Shot[];
  /** Rival ships you have sunk (their outline and length are revealed). */
  readonly sunk: readonly Ship[];
  readonly last: { readonly seat: Seat; readonly shot: Shot } | null;
}
