import type { PerSeat, Seat } from "../../match/seats";

export type Side = "left" | "right";

/** One tap on a big button: a push of water. `seat`, when given, must be the sender. */
export interface PushAction {
  readonly type: "push";
  readonly seat?: Seat;
  readonly side: Side;
}

export interface Vec {
  readonly x: number;
  readonly y: number;
}

export interface Mover extends Vec {
  readonly vx: number;
  readonly vy: number;
}

export type TankEvent = "push" | "bounce" | "score" | "replace" | "spawn";

export interface Tank {
  /** The active ball, or null while the next one is on its way. */
  readonly ball: Mover | null;
  /** Steps until the next ball appears (only while `ball` is null). */
  readonly spawnIn: number;
  /** How many balls this tank has been dealt; picks the next seeded start. */
  readonly dealt: number;
  /** Steps the ball has lain on the bottom. */
  readonly resting: number;
  readonly cooldown: Readonly<Record<Side, number>>;
  /** Balls through the hoop. */
  readonly count: number;
  /** What happened in the last step, for sound and effects. */
  readonly events: readonly TankEvent[];
}

export interface FlowState {
  /** Steps played since the round began. */
  readonly tick: number;
  readonly tanks: PerSeat<Tank>;
  /** The seeded start x of every ball a tank is dealt, in order. Both tanks read the same list. */
  readonly starts: readonly number[];
  /** Cumulative steps at which the current turns around. */
  readonly flips: readonly number[];
  /** Direction of the current before the first turn: 1 pushes right, -1 left. */
  readonly sign: 1 | -1;
  readonly result: Seat | "draw" | null;
}

export interface TankView {
  readonly ball: Mover | null;
  readonly waiting: number;
  readonly cooldown: Readonly<Record<Side, number>>;
  readonly count: number;
  readonly events: readonly TankEvent[];
}

/** What a seat sees, all public. Each tank is in its own seat's frame, so one view serves both. */
export interface FlowView {
  readonly you: Seat;
  readonly tick: number;
  readonly me: TankView;
  readonly rival: TankView;
  /** Sideways drift of the water now, in units per second (the same in both tanks). */
  readonly current: number;
  /** Steps until the next turn of the current. */
  readonly currentFor: number;
  readonly target: number;
  /** Steps left on the stall guard. */
  readonly guardLeft: number;
  readonly result: Seat | "draw" | null;
}
