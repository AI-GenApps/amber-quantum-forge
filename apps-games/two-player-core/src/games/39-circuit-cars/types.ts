import type { PerSeat, Seat } from "../../match/seats";

export interface Vec {
  readonly x: number;
  readonly y: number;
}

/**
 * The stick in the seat's own frame: x to the right, y toward the far side of the seat's half (up
 * on its screen), each -1 to 1; the core clamps the length to 1. The direction is where the car
 * turns to head, the length (0 to 1) is the throttle. `seat`, when given, must be the sender.
 */
export interface SteerAction {
  readonly type: "steer";
  readonly seat?: Seat;
  readonly x: number;
  readonly y: number;
}

/** The stick let go: the throttle drops to 0 and the car brakes. */
export interface ReleaseAction {
  readonly type: "release";
  readonly seat?: Seat;
}

export type CarAction = SteerAction | ReleaseAction;

/** A car in the world frame. */
export interface Car extends Vec {
  /** Radians, world frame, y down: 0 points right, a quarter turn points down the screen. */
  readonly heading: number;
  readonly speed: number;
  /** Progress along the lap, unwrapped: 0 at the start line, below 0 behind it, grows each lap. */
  readonly dist: number;
  /** Laps finished and the next gate (0 to 3) of the lap in progress. */
  readonly laps: number;
  readonly gate: number;
}

export interface CarState {
  readonly tick: number;
  readonly cars: PerSeat<Car>;
  /** Each seat's stick in the world frame (length 0 to 1). */
  readonly sticks: PerSeat<Vec>;
  readonly result: Seat | "draw" | null;
}

export interface CarView extends Car {
  /** 1 to 7: the lap the car is on. */
  readonly lap: number;
}

/** What a seat sees, all public, in its own frame (the track turned half a turn for seat 2). */
export interface RaceView {
  readonly you: Seat;
  readonly tick: number;
  readonly left: number;
  readonly me: CarView;
  readonly rival: CarView;
  /** 1 when this seat leads, else 2 (1 for both when exactly level). */
  readonly place: 1 | 2;
  /** The stick this seat holds, in its own frame as sent. */
  readonly stick: Vec;
  readonly result: Seat | "draw" | null;
}
