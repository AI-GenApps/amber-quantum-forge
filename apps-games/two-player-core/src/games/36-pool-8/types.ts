import type { Point } from "../../input/geometry";
import type { PerSeat, Seat } from "../../match/seats";

/** A ball in the world frame (seat 1 at the bottom). A potted ball keeps its id and sits at rest. */
export interface Ball {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly potted: boolean;
}

/**
 * Actions, all in the seat's own frame (up is toward the far end of the table):
 * - `place` moves the cue ball while it is in hand (sent while dragging);
 * - `aim` holds the pull vector from the cue ball to the finger; the shot flies the opposite way;
 * - `release` confirms a placement or launches the held pull (under 8 units it is dropped);
 * - `cancel` drops the pull.
 */
export type PoolAction =
  | { readonly type: "place"; readonly x: number; readonly y: number }
  | { readonly type: "aim"; readonly dx: number; readonly dy: number }
  | { readonly type: "release" }
  | { readonly type: "cancel" };

export type Stage = "place" | "aim" | "roll" | "beat" | "over";

export type FoulKind = "scratch" | "wrong-ball" | "no-cushion" | "timeout";

/** What happened since the cue ball was struck, in the order it happened. */
export interface ShotLog {
  /** The first ball the cue ball touched. */
  readonly firstContact: number | null;
  /** Some ball touched a cushion after that first contact. */
  readonly cushion: boolean;
  /** Ids potted this shot, the cue ball included. */
  readonly potted: readonly number[];
  /** The shooter's balls on the table when the shot began. */
  readonly ownBefore: number;
}

export interface LastShot {
  readonly seat: Seat;
  readonly foul: FoulKind | null;
  readonly potted: readonly number[];
  /** The shooter keeps the turn. */
  readonly kept: boolean;
}

export type Ending = "black-won" | "black-early" | "black-foul" | "cap";

export interface PoolState {
  readonly tick: number;
  readonly stage: Stage;
  readonly stageTick: number;
  readonly turn: Seat;
  readonly balls: readonly Ball[];
  /** The cue ball is in hand: the shooter places it before the shot. */
  readonly inHand: boolean;
  /** The pull in place, in the world frame. */
  readonly held: Point | null;
  readonly shot: ShotLog;
  /** Shots taken, timed-out turns included. */
  readonly shots: PerSeat<number>;
  readonly last: LastShot | null;
  readonly winner: Seat | null;
  readonly draw: boolean;
  readonly ending: Ending | null;
}

export type BallGroup = "cue" | "own" | "rival" | "black";

export interface BallView extends Point {
  readonly id: number;
  readonly group: BallGroup;
  readonly vx: number;
  readonly vy: number;
  readonly potted: boolean;
}

export interface AimView {
  /** The pull in the seat's frame. */
  readonly dx: number;
  readonly dy: number;
  readonly power: number;
  /** False while the pull is shorter than 8 units: release then cancels. */
  readonly armed: boolean;
  /** From the cue ball to where the line stops: the first ball or the cushion. */
  readonly line: readonly [Point, Point];
  /** The ball the line ends on, if any. */
  readonly contact: number | null;
}

/** Nothing is hidden; the pull is only given to the seat that holds it. */
export interface PoolView {
  readonly you: Seat;
  readonly turn: Seat;
  readonly yourTurn: boolean;
  readonly stage: Stage;
  readonly tick: number;
  readonly stageAge: number;
  readonly shotNo: number;
  readonly inHand: boolean;
  readonly balls: readonly BallView[];
  /** Balls left in each seat's group. */
  readonly left: PerSeat<number>;
  /** Ids a shot may touch first (the black once the group is cleared). */
  readonly legalFirst: readonly number[];
  readonly aim: AimView | null;
  readonly last: LastShot | null;
  readonly winner: Seat | null;
  readonly draw: boolean;
  readonly ending: Ending | null;
}
