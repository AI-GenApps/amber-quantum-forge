import type { PerSeat, Seat } from "../../match/seats";
import type { GameCore } from "../../match/types";

export interface Ball {
  readonly id: number;
  /** The seat whose colour the ball has (seat 1 coral, seat 2 blue). */
  readonly colour: Seat;
  /** Table position of the centre, y down, seat 1 at the bottom. */
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  /** Steps since the ball rolled out. */
  readonly age: number;
  /** The seat whose neck is reaching for the ball. A claimed ball holds still. */
  readonly claimed: Seat | null;
}

/** A neck reaching for a ball: out for 8 steps (the ball is eaten on arrival), back for 8. */
export interface Neck {
  readonly ball: number;
  /** Steps since the tap, 0 to 16. */
  readonly age: number;
}

/** A value shown at the gator's mouth, in table coordinates. */
export interface Flash {
  readonly value: number;
  readonly x: number;
  readonly y: number;
  readonly age: number;
}

export interface GatorState {
  readonly tick: number;
  readonly balls: readonly Ball[];
  readonly nextId: number;
  /** Steps until the dispenser drops the next ball. */
  readonly spawnIn: number;
  readonly scores: PerSeat<number>;
  readonly necks: PerSeat<Neck | null>;
  readonly flashes: PerSeat<Flash | null>;
  readonly winner: Seat | null;
}

/** Tap a ball in your half, or `null` for a tap on empty water (does nothing). */
export interface GatorAction {
  readonly type: "tap";
  readonly ball: number | null;
}

export interface BallView {
  readonly id: number;
  /** True for a ball of the viewing seat's colour (worth +2), false for the rival's (-1). */
  readonly mine: boolean;
  /** Position in the viewing seat's frame: its own half is the bottom half, y down. */
  readonly x: number;
  readonly y: number;
  readonly inMyHalf: boolean;
  /** Still rolling. */
  readonly moving: boolean;
  /** A neck is already reaching for it. */
  readonly claimed: boolean;
  readonly age: number;
}

export type NeckPhase = "idle" | "out" | "back";

export interface NeckView {
  readonly phase: NeckPhase;
  /** Steps until the seat may tap again (0 when idle). */
  readonly cooldown: number;
}

export interface FlashView {
  readonly value: number;
  readonly x: number;
  readonly y: number;
  readonly age: number;
}

export interface GatorView {
  readonly you: Seat;
  readonly tick: number;
  readonly balls: readonly BallView[];
  readonly scores: PerSeat<number>;
  readonly necks: PerSeat<NeckView>;
  readonly flashes: PerSeat<FlashView | null>;
}

export type GatorCore = GameCore<GatorState, GatorAction, GatorView>;
