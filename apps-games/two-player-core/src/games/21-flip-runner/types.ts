import type { PerSeat, Seat } from "../../match/seats";

/** 0 is the seat's own left wall, 1 its right wall. */
export type Wall = 0 | 1;

/** A gap has no wall (the runner falls); a spike strip is lined with spikes. Both are unsafe. */
export type ZoneKind = "gap" | "spike";

/** An unsafe stretch of one wall, from distance `start` to `end` in pt. Both seats get the same list. */
export interface Zone {
  readonly id: number;
  readonly wall: Wall;
  readonly kind: ZoneKind;
  readonly start: number;
  readonly end: number;
}

/** The only action: flip to the other wall. */
export interface FlipAction {
  readonly type: "flip";
}

export interface Runner {
  /** The wall it clings to, or the wall it is flying to while airborne. */
  readonly wall: Wall;
  /** Steps of flight left; 0 while it clings. */
  readonly air: number;
  /** Steps left before the next flip is allowed (counts after landing). */
  readonly cool: number;
  readonly alive: boolean;
  /** Step it was knocked out, or null while it runs. */
  readonly diedAt: number | null;
  /** Distance when it was knocked out, or null while it runs. */
  readonly diedDistance: number | null;
  /** Step of the last accepted flip, for the trail. */
  readonly flipAt: number | null;
}

export type FlipResult = Seat | "draw";

export interface FlipState {
  readonly tick: number;
  /** Distance every running seat has travelled, in pt. */
  readonly distance: number;
  readonly zones: readonly Zone[];
  readonly runners: PerSeat<Runner>;
  readonly result: FlipResult | null;
}

/** A zone as a seat sees it: `ahead` is the distance from the runner's front to the zone start (0 or less: it overlaps). */
export interface ViewZone extends Zone {
  readonly ahead: number;
}

/** What a seat sees: its own corridor, and the public distance and state of the rival. */
export interface FlipView {
  readonly you: Seat;
  readonly tick: number;
  readonly wall: Wall;
  readonly air: number;
  readonly cool: number;
  /** True when a flip would be accepted now. */
  readonly canFlip: boolean;
  readonly alive: boolean;
  readonly distance: number;
  readonly speed: number;
  /** The next zones within sight, nearest first, at most 8. */
  readonly zones: readonly ViewZone[];
  readonly rival: { readonly distance: number; readonly alive: boolean };
  readonly result: FlipResult | null;
}
