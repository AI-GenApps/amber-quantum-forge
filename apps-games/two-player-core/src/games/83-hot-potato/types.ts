import type { PerSeat, Seat } from "../../match/seats";
import type { GameCore } from "../../match/types";

/** The throw meter of the seat holding the potato. */
export interface Meter {
  /** Steps for the marker to sweep left to right and back. */
  readonly period: number;
  /** Where the marker is in the sweep, 0 to period - 1 (0 is the left edge). */
  readonly phase: number;
  /** The green zone, as fractions of the bar. */
  readonly zoneStart: number;
  readonly zoneWidth: number;
}

export interface Flight {
  /** The seat the potato is flying to. */
  readonly to: Seat;
  /** Steps until it lands. */
  readonly left: number;
}

export interface PotatoState {
  readonly tick: number;
  /** Steps of fuse left. Hidden from the views. */
  readonly fuse: number;
  /** The seat holding the potato, or null while it flies. */
  readonly holder: Seat | null;
  readonly flight: Flight | null;
  /** Good throws so far this round; they speed the meter up and shrink its zone. */
  readonly passes: number;
  readonly meter: Meter;
  /** Steps of fumble lockout left per seat. */
  readonly locks: PerSeat<number>;
  /** Good throws per seat. */
  readonly throws: PerSeat<number>;
  /** The seat holding the potato when the fuse ended. */
  readonly loser: Seat | null;
}

export interface ThrowAction {
  readonly type: "throw";
}

export type Heat = "warm" | "hot" | "flaming";

export interface MeterView {
  /** Marker position along the bar, 0 (left) to 1 (right). */
  readonly pos: number;
  /** Which way the marker is moving: 1 to the right, -1 to the left. */
  readonly dir: 1 | -1;
  readonly phase: number;
  readonly period: number;
  readonly zoneStart: number;
  readonly zoneWidth: number;
  /** True while the marker is inside the green zone. */
  readonly inZone: boolean;
}

export interface PotatoView {
  readonly you: Seat;
  readonly tick: number;
  readonly holder: Seat | null;
  readonly flight: Flight | null;
  /** The meter of the holder (both seats see it move); null while the potato flies. */
  readonly meter: MeterView | null;
  readonly heat: Heat;
  readonly locks: PerSeat<number>;
  readonly passes: number;
  /** Good throws per seat. */
  readonly throws: PerSeat<number>;
  /** True once the fuse has ended. */
  readonly exploded: boolean;
}

export type PotatoCore = GameCore<PotatoState, ThrowAction, PotatoView>;
