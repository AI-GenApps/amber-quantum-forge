import type { PerSeat, Seat } from "../../match/seats";

/** `slide`: the shield's target x in the seat's own frame (the core clamps it to the sea). */
export interface SlideAction {
  readonly type: "slide";
  readonly x: number;
}
export type ShieldAction = SlideAction;

/** One shot, drawn from the seed before the round: where on the rival hull it aims and its timing jitter. */
export interface Shot {
  readonly targetX: number;
  readonly jitter: number;
}

export interface Cannonball {
  readonly id: number;
  readonly shooter: Seat;
  /** World frame. */
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  /** Where on the hull it was aimed. */
  readonly targetX: number;
}

export interface Boat {
  /** Index of the next shot in the boat's schedule. */
  readonly shot: number;
  /** Step at which the cannon fires. */
  readonly fireAt: number;
}

export type ShotEventKind = "block" | "hit" | "fire";

/** What happened in the latest step, for sound and splashes. `seat` is the seat it happened to (the defender), or the shooter for `fire`. */
export interface ShotEvent {
  readonly kind: ShotEventKind;
  readonly seat: Seat;
  readonly x: number;
  readonly y: number;
}

export interface ShieldState {
  readonly tick: number;
  /** World frame x of each shield and of the target it is moving to. */
  readonly shields: PerSeat<number>;
  readonly aims: PerSeat<number>;
  readonly boats: PerSeat<Boat>;
  readonly schedule: PerSeat<readonly Shot[]>;
  readonly balls: readonly Cannonball[];
  readonly nextId: number;
  readonly hits: PerSeat<number>;
  readonly blocks: PerSeat<number>;
  readonly target: number;
  /** True once a tie at the target has been replayed. */
  readonly replayed: boolean;
  readonly events: readonly ShotEvent[];
  readonly winner: Seat | "draw" | null;
}

export interface Telegraph {
  /** Where on the target hull the coming shot is aimed. */
  readonly targetX: number;
  /** Steps until it fires. */
  readonly left: number;
}

export interface BallView {
  readonly id: number;
  readonly shooter: Seat;
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly targetX: number;
}

/** Everything is public. Coordinates are in the viewing seat's own frame (its boat is at the bottom). */
export interface ShieldView {
  readonly you: Seat;
  readonly tick: number;
  readonly over: boolean;
  readonly shields: PerSeat<number>;
  readonly aims: PerSeat<number>;
  /** The warning each boat's cannon shows, if it is about to fire. */
  readonly telegraphs: PerSeat<Telegraph | null>;
  readonly balls: readonly BallView[];
  readonly hits: PerSeat<number>;
  readonly blocks: PerSeat<number>;
  readonly target: number;
  readonly events: readonly ShotEvent[];
}
