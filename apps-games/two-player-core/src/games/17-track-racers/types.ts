import type { PerSeat, Seat } from "../../match/seats";
import type { Ahead } from "./track";

export interface Car {
  /** Distance along the centre line since the start line. */
  readonly s: number;
  readonly speed: number;
  /** Heat meter, 0 to 1. A full meter is a spin-out. */
  readonly heat: number;
  /** Steps left in a spin-out; 0 when the car is running. */
  readonly spin: number;
  /** Whether the seat's finger is down. */
  readonly throttle: boolean;
}

export interface TrackState {
  readonly tick: number;
  readonly cars: PerSeat<Car>;
  /** The seat that wins an exact tie at the line. */
  readonly firstSeat: Seat;
  /** Set once the race is decided. */
  readonly winner: Seat | "draw" | null;
}

/** Finger down or up. Setting the state a seat already has is allowed and changes nothing. */
export interface TrackAction {
  readonly type: "throttle";
  readonly on: boolean;
}

/** What the rival's car shows: all public. */
export interface CarView {
  readonly s: number;
  readonly laps: number;
  readonly speed: number;
  readonly spinning: boolean;
}

export interface TrackView {
  readonly you: Seat;
  readonly tick: number;
  readonly cars: PerSeat<CarView>;
  /** The seat's own heat meter (the rival's is not shown). */
  readonly heat: number;
  /** Steps of spin-out left on the seat's own car. */
  readonly spin: number;
  readonly throttle: boolean;
  readonly ahead: Ahead;
  readonly winner: Seat | "draw" | null;
}
