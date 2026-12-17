import type { PerSeat, Seat } from "../../match/seats";

/** Hold input: which pedals are down. The last `hold` stays in force until the next one. */
export interface HoldAction {
  readonly type: "hold";
  readonly brake: boolean;
  readonly throttle: boolean;
}
export type WheelieAction = HoldAction;

/**
 * flat: front wheel still down. up: in the wheelie. landed: the wheel came back down.
 * over: it looped out. capped: it hit the 20 s cap. missed: no lift in the 5 s lead-in.
 */
export type BikePhase = "flat" | "up" | "landed" | "over" | "capped" | "missed";

export interface Bike {
  /** Pitch angle in degrees, 0 = both wheels down, positive = nose up. */
  readonly a: number;
  /** Pitch speed in degrees per second. */
  readonly w: number;
  readonly throttle: boolean;
  readonly brake: boolean;
  readonly phase: BikePhase;
  /** The step the front wheel lifted, or null before that. */
  readonly upAt: number | null;
  /** The run's final time in steps once the run is over, else 0. */
  readonly time: number;
}

export interface WheelieState {
  readonly tick: number;
  readonly bikes: PerSeat<Bike>;
  readonly over: boolean;
}

export interface BikeView extends Bike {
  /** The run is over for this bike. */
  readonly done: boolean;
  /** Time in the wheelie so far, in steps (the final time once done). */
  readonly held: number;
}

export interface WheelieView {
  readonly you: Seat;
  readonly tick: number;
  readonly bikes: PerSeat<BikeView>;
  /** Steps left of the 5 s lead-in. */
  readonly leadInLeft: number;
  /** Steps left of the 25 s round. */
  readonly roundLeft: number;
  readonly over: boolean;
}
