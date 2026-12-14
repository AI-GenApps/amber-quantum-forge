import type { PerSeat, Seat } from "../../match/seats";

/** The one input: finger down (run) or up (turn on the spot). */
export interface PressAction {
  readonly type: "press";
  readonly down: boolean;
}
export type CheeseAction = PressAction;

export interface Mouse {
  readonly x: number;
  readonly y: number;
  /** Degrees, 0 = toward +x, growing clockwise on screen. */
  readonly heading: number;
  /** Steps of daze left; a dazed mouse neither moves nor turns. */
  readonly dazed: number;
  readonly pressed: boolean;
}

export interface Cheese {
  readonly x: number;
  readonly y: number;
}

export type PawSide = "left" | "right";

export interface Paw {
  readonly id: number;
  readonly side: PawSide;
  readonly y: number;
  /** The step the telegraph started. */
  readonly born: number;
  /** Seats this paw has already dazed. */
  readonly hit: readonly Seat[];
}

export interface CheeseState {
  readonly tick: number;
  readonly mice: PerSeat<Mouse>;
  readonly cheese: Cheese | null;
  /** Step at which the next cheese appears while there is none. */
  readonly cheeseAt: number;
  /** Step at which the cheese in the yard moves on if nobody takes it. */
  readonly cheeseStale: number;
  readonly cheeseIndex: number;
  readonly paws: readonly Paw[];
  readonly pawIndex: number;
  readonly nextPawAt: number;
  readonly pawSeed: number;
  readonly cheeseSeed: number;
  readonly scores: PerSeat<number>;
  /** Wins ties for one cheese on one step; the seat that moves first this round. */
  readonly firstSeat: Seat;
  readonly winner: Seat | "draw" | null;
}

export type PawPhase = "telegraph" | "reach" | "hold" | "retract";

export interface PawView {
  readonly id: number;
  readonly side: PawSide;
  readonly y: number;
  readonly phase: PawPhase;
  /** Steps since the telegraph began. */
  readonly age: number;
  /** Steps until the paw is gone. */
  readonly remaining: number;
  /** Centre of the paw head; null while only the floor strip shows. */
  readonly head: Cheese | null;
}

export interface MouseView extends Mouse {}

export interface CheeseView {
  readonly you: Seat;
  readonly tick: number;
  readonly mice: PerSeat<MouseView>;
  readonly cheese: Cheese | null;
  readonly paws: readonly PawView[];
  readonly scores: PerSeat<number>;
  readonly winner: Seat | "draw" | null;
}
