import type { PerSeat, Seat } from "../../match/seats";

/** Tiles 1 to 12 on each seat's rail. */
export const TILE_COUNT = 12;
export const ALL_TILES: readonly number[] = Array.from({ length: TILE_COUNT }, (_, i) => i + 1);
/** The sum of all twelve tiles: the score of a rail nothing was shut on. */
export const FULL_SCORE = (TILE_COUNT * (TILE_COUNT + 1)) / 2;

export type Dice = readonly [number, number];

/** `roll`: the seat must roll. `shut`: the seat rolled and must shut a matching set. `done`: round decided. */
export type ShutPhase = "roll" | "shut" | "done";

export type ShutAction =
  | { readonly type: "roll" }
  | { readonly type: "shut"; readonly tiles: readonly number[] };

export interface ShutState {
  readonly firstSeat: Seat;
  readonly turn: Seat;
  readonly phase: ShutPhase;
  /** Open tiles per seat, ascending. */
  readonly open: PerSeat<readonly number[]>;
  /** The last roll, kept after a stuck roll so the shell can show it. */
  readonly dice: Dice | null;
  /** True when the last roll could not be made and ended the turn. */
  readonly stuck: boolean;
  /** Final score of each seat once its turn is over (sum of its open tiles), else null. */
  readonly scores: PerSeat<number | null>;
  /** Set when the round is decided. */
  readonly winner: Seat | "draw" | null;
}

/** What one seat may see: the game is open, so this is both rails and the dice. */
export interface ShutView {
  readonly you: Seat;
  readonly firstSeat: Seat;
  readonly turn: Seat;
  readonly phase: ShutPhase;
  readonly open: PerSeat<readonly number[]>;
  readonly dice: Dice | null;
  readonly stuck: boolean;
  readonly scores: PerSeat<number | null>;
  /** The first seat's final score once known: the score the second seat has to beat. */
  readonly target: number | null;
  readonly winner: Seat | "draw" | null;
}
