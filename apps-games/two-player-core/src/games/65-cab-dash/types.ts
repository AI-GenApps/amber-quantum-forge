import type { PerSeat, Seat } from "../../match/seats";

export type SwipeDir = "left" | "right" | "up";

/** A swipe in the seat's own frame: left and right are the seat's own, up is toward its horizon. */
export interface CabAction {
  readonly type: "swipe";
  readonly seat: Seat;
  readonly dir: SwipeDir;
}

/** A row of parked cars: `lanes` hold a car, the rest are free. `z` is where the cars' front ends. */
export interface TrafficRow {
  readonly z: number;
  readonly lanes: readonly number[];
}

export type CabEvent = "crash" | "jump" | "land" | "lane";

export interface Cab {
  /** Distance driven (the cab's front), metres. */
  readonly z: number;
  readonly speed: number;
  /** The lane it is in or changing to (0 left, 1 middle, 2 right). */
  readonly lane: number;
  /** The lane the current change started from. */
  readonly from: number;
  /** Steps left in the lane change (0 when none). */
  readonly shift: number;
  /** One queued lane change (-1 left, +1 right), started when the current one ends. */
  readonly queued: -1 | 1 | null;
  /** Steps left airborne. */
  readonly air: number;
  /** Steps left before the next jump is allowed. */
  readonly rest: number;
  /** Steps left of the stumble after a crash (no swipes). */
  readonly stumble: number;
  /** Cars this cab has knocked off its road, as row * 3 + lane. */
  readonly removed: readonly number[];
  readonly crashes: number;
}

export interface CabState {
  readonly tick: number;
  readonly rows: readonly TrafficRow[];
  readonly cabs: PerSeat<Cab>;
  readonly winner: Seat | "draw" | null;
  readonly events: PerSeat<readonly CabEvent[]>;
}

export interface RowView {
  /** Metres from the cab's front to the cars' front (negative while the cab overlaps them). */
  readonly dist: number;
  /** The lanes that still hold a car. */
  readonly lanes: readonly number[];
}

export interface CabView {
  readonly you: Seat;
  readonly tick: number;
  readonly finish: number;
  readonly own: {
    readonly distance: number;
    readonly speed: number;
    readonly lane: number;
    /** The lane as a number between 0 and 2, in between lanes during a change. */
    readonly lanePos: number;
    readonly queued: -1 | 1 | null;
    readonly air: number;
    readonly rest: number;
    readonly stumble: number;
  };
  /** The next rows on the seat's own road, nearest first. */
  readonly rows: readonly RowView[];
  readonly rival: { readonly distance: number; readonly speed: number };
  readonly winner: Seat | "draw" | null;
  readonly events: readonly CabEvent[];
}
