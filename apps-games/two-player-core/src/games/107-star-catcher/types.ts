import type { PerSeat, Seat } from "../../match/seats";

/**
 * The stick in the sender's own frame: x to the right, y toward the far side of the seat's half,
 * each from -1 to 1 (the core clamps the length to 1). The seat is the sender.
 */
export interface SteerAction {
  readonly type: "steer";
  readonly x: number;
  readonly y: number;
}

/** The finger lifts: the target velocity is zero and the comet coasts to a stop. */
export interface ReleaseAction {
  readonly type: "release";
}

export type StarAction = SteerAction | ReleaseAction;

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Mover extends Point {
  /** Units per second. */
  readonly vx: number;
  readonly vy: number;
}

export interface Comet extends Mover {
  /** The stick in the world frame, length 0 to 1. */
  readonly stick: Point;
  /** Steps left out of the field after a black hole; 0 when in play. */
  readonly stun: number;
  /** Steps left of respawn immunity. */
  readonly immune: number;
}

export interface Star extends Point {
  readonly id: number;
  /** The tick the star appeared. */
  readonly born: number;
}

export type StarEvent = "star" | "swallow" | "respawn" | "spawn";

export interface StarState {
  readonly tick: number;
  readonly comets: PerSeat<Comet>;
  readonly stars: PerSeat<number>;
  readonly holes: readonly Mover[];
  readonly star: Star | null;
  readonly nextStarAt: number;
  readonly nextId: number;
  readonly lastStar: Point | null;
  readonly events: readonly StarEvent[];
}

export interface CometView extends Mover {
  readonly stars: number;
  readonly stun: number;
  readonly immune: number;
}

export interface StarView extends Point {
  readonly id: number;
  /** 0 to 1: the star fades in and cannot be taken before 1. */
  readonly fade: number;
}

/** One seat's data in its own frame (the field turned half a turn for the top seat); all of it public. */
export interface StarCatcherView {
  readonly you: Seat;
  readonly tick: number;
  readonly width: number;
  readonly height: number;
  readonly target: number;
  readonly own: CometView;
  readonly rival: CometView;
  readonly star: StarView | null;
  readonly holes: readonly Mover[];
  readonly events: readonly StarEvent[];
}
