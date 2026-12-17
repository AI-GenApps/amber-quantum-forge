import type { PerSeat, Seat } from "../../match/seats";
import type { GameCore } from "../../match/types";

export type DishKind = "slice" | "rice" | "decoy";

export interface Dish {
  readonly id: number;
  readonly kind: DishKind;
  /** Slot on the ring, 0 to 11. The slot turns with the ring. */
  readonly slot: number;
  /** Steps since the dish appeared. */
  readonly age: number;
}

/** What a seat just ate (or hit by mistake), shown for half a second. */
export interface Flash {
  readonly value: number;
  readonly kind: DishKind;
  /** Where on the ring (world degrees) the dish was. */
  readonly angle: number;
  readonly age: number;
}

export interface SushiState {
  /** Steps played this round. */
  readonly tick: number;
  /** Ring turn in degrees, 0 to 360. */
  readonly rotation: number;
  readonly dishes: readonly Dish[];
  readonly nextId: number;
  /** Steps until the next dish appears. */
  readonly spawnIn: number;
  readonly scores: PerSeat<number>;
  /** Steps of miss lockout left per seat. */
  readonly locks: PerSeat<number>;
  readonly flashes: PerSeat<Flash | null>;
  readonly winner: Seat | null;
}

/** Tap a dish in your half, or `null` for a tap on empty ring (a miss). */
export interface SushiAction {
  readonly type: "tap";
  readonly dish: number | null;
}

export interface DishView {
  readonly id: number;
  readonly kind: DishKind;
  /** What eating it scores: 1, 3 or -1. */
  readonly value: number;
  /** Ring angle in world degrees, 0 to 360. 0 to 180 is the bottom (seat 1) half. */
  readonly angle: number;
  /** Whose half the dish centre is in. */
  readonly half: Seat;
  /** True when the dish is in the viewing seat's half, so it is a legal target. */
  readonly mine: boolean;
  readonly age: number;
  /** Steps until the dish turns out of its half. */
  readonly left: number;
}

export interface SushiView {
  readonly you: Seat;
  readonly tick: number;
  readonly rotation: number;
  readonly dishes: readonly DishView[];
  readonly scores: PerSeat<number>;
  /** Steps of miss lockout left per seat. */
  readonly locks: PerSeat<number>;
  readonly flashes: PerSeat<Flash | null>;
}

export type SushiCore = GameCore<SushiState, SushiAction, SushiView>;
