import type { PerSeat, Seat } from "../../match/seats";

export type CarAction =
  | { readonly type: "drive"; readonly seat: Seat; readonly on: boolean }
  | { readonly type: "jump"; readonly seat: Seat };

export type CarEvent = "hit" | "bump" | "jump" | "flip" | "freeze" | "reset";

export interface Car {
  readonly x: number;
  readonly y: number;
  /** Angle in radians, counter-clockwise; 0 is upright. */
  readonly a: number;
  readonly vx: number;
  readonly vy: number;
  readonly w: number;
  /** 1 faces right, -1 faces left. */
  readonly facing: 1 | -1;
  readonly driving: boolean;
  /** A wheel touched a surface in the last step. */
  readonly grounded: boolean;
  /** A flip is still available in this stretch of air. */
  readonly canFlip: boolean;
  /** Steps left of the jump lock. */
  readonly lock: number;
  /** Steps left of a flip in progress. */
  readonly flip: number;
  /** Steps until this car's head can score for the rival by touching a surface again. */
  readonly headCool: number;
}

export interface Plank {
  readonly angle: number;
  readonly spin: number;
}

export interface CarState {
  readonly tick: number;
  readonly cars: PerSeat<Car>;
  readonly plank: Plank;
  /** Head hits scored by each seat. */
  readonly hits: PerSeat<number>;
  /** Steps left of the freeze after a point; 0 while play runs. */
  readonly freeze: number;
  readonly winner: Seat | "draw" | null;
  readonly events: readonly CarEvent[];
}

export interface CarView extends Omit<Car, "facing"> {
  readonly facing: 1 | -1;
  /** The head circle's centre. */
  readonly head: { readonly x: number; readonly y: number };
}

/** One seat's data in its own frame: its car starts on the left and faces right. */
export interface CarClashView {
  readonly you: Seat;
  readonly tick: number;
  readonly own: CarView;
  readonly rival: CarView;
  readonly plank: Plank;
  readonly hits: { readonly own: number; readonly rival: number };
  readonly frozen: boolean;
  readonly ended: boolean;
  readonly events: readonly CarEvent[];
}
