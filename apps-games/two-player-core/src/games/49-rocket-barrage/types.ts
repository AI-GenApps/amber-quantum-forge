import type { PerSeat, Seat } from "../../match/seats";

/** A press: fire a rocket at the current heading from the current wheel position. */
export interface FireAction {
  readonly type: "fire";
}

/** A rocket in flight. Position and velocity are in the world frame, velocity in units per step. */
export interface Rocket {
  readonly id: number;
  readonly seat: Seat;
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  /** True once it has bounced off a side wall; a second wall contact removes it. */
  readonly bounced: boolean;
}

export interface Coin {
  readonly x: number;
  readonly y: number;
}

export interface BarrageState {
  readonly tick: number;
  readonly firstSeat: Seat;
  /** Phase of each seat's wheel on its rail, rolled from the seed. */
  readonly phase: PerSeat<number>;
  /** The step at which each seat may fire again. */
  readonly readyAt: PerSeat<number>;
  /** The step until which a seat's wheel flashes after being hit. */
  readonly flashUntil: PerSeat<number>;
  readonly rockets: readonly Rocket[];
  readonly nextId: number;
  readonly hits: PerSeat<number>;
  /** Hits needed to win; 10, or 9 in the replay after a double finish. */
  readonly target: number;
  /** The coin, or null while it waits to reappear. */
  readonly coin: Coin | null;
  /** The step at which a taken coin comes back. */
  readonly coinAt: number;
  readonly winner: Seat | "draw" | null;
}

export interface RocketView {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly mine: boolean;
  readonly bounced: boolean;
}

/** A launcher in the viewing seat's own frame (its own at the bottom, the rival's at the top). */
export interface WheelView {
  readonly x: number;
  readonly y: number;
  /** Rocket heading in degrees in its owner's frame; positive leans to the owner's right. */
  readonly heading: number;
  /** `wheelX(phase, tick)` is this wheel's x in the viewing frame at any step. */
  readonly phase: number;
  /** `headingAt(headingStart, tick)` is its heading at any step. */
  readonly headingStart: number;
  /** Steps until it may fire again (0 when ready). */
  readonly readyIn: number;
  /** Steps the hit flash lasts still. */
  readonly flashLeft: number;
}

export interface BarrageView {
  readonly you: Seat;
  readonly tick: number;
  readonly me: WheelView;
  readonly rival: WheelView;
  readonly rockets: readonly RocketView[];
  readonly coin: Coin | null;
  /** Steps until a taken coin reappears (0 while it is there). */
  readonly coinIn: number;
  readonly hits: PerSeat<number>;
  readonly target: number;
  readonly winner: Seat | "draw" | null;
}
