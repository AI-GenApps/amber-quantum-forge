import type { PerSeat, Seat } from "../../match/seats";

/** The only input: move the car one lane toward `dir` (-1 left, 1 right) in the seat's own frame. */
export interface SteerAction {
  readonly type: "steer";
  readonly dir: -1 | 1;
}

/** One row of obstacles. `mask` has a bit per lane (lane 0 is bit 0); a set bit is a blocked lane. */
export interface Row {
  readonly id: number;
  /** The step at which the row passes the front of the car. */
  readonly at: number;
  readonly mask: number;
}

export interface Car {
  readonly lane: number;
  /** The lane the car left; while a change is in progress the car covers both lanes. */
  readonly from: number;
  /** A new lane change is allowed from this step on. */
  readonly lockUntil: number;
  /** The step the car hit an obstacle, or null while it drives. */
  readonly crashedAt: number | null;
}

export interface RoadState {
  /** Fixed steps played in this round. */
  readonly tick: number;
  /** The rows of the whole round; the same road for both seats. */
  readonly rows: readonly Row[];
  /** Index of the first row that has not yet passed the cars. */
  readonly cursor: number;
  readonly cars: PerSeat<Car>;
  /** The round winner, "draw", or null while the cars still run. */
  readonly result: Seat | "draw" | null;
}

export interface RowView {
  readonly id: number;
  readonly mask: number;
  /** Steps until the row reaches the car. */
  readonly ticks: number;
  /** Distance to the car in pt at the current scroll speed. */
  readonly distance: number;
}

/** What one seat sees: its own car, the road ahead and both survival times (all public). */
export interface RoadView {
  readonly you: Seat;
  readonly tick: number;
  /** Scroll speed in pt per second. */
  readonly speed: number;
  readonly lane: number;
  readonly from: number;
  /** True while a lane change is in progress (the car covers both lanes, no new change). */
  readonly moving: boolean;
  readonly crashed: boolean;
  /** The rows within sight, nearest first. */
  readonly rows: readonly RowView[];
  /** Steps survived by each seat in this round. */
  readonly survival: PerSeat<number>;
  readonly result: Seat | "draw" | null;
}
