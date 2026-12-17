import type { PerSeat, Seat } from "../../match/seats";

/**
 * Slide: the frog's target x in the seat's own frame (0 to 100, left to right on its own screen);
 * the core clamps it to the frog's range. `seat`, when given, must be the sender.
 */
export interface SlideAction {
  readonly type: "slide";
  readonly seat?: Seat;
  readonly x: number;
}

/** Shoot the tongue straight ahead from the frog's current x. */
export interface ShootAction {
  readonly type: "shoot";
  readonly seat?: Seat;
}

export type FrogAction = SlideAction | ShootAction;

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** A position and a velocity (per fixed step). */
export interface Mover extends Point {
  readonly vx: number;
  readonly vy: number;
}

export type TonguePhase = "idle" | "out" | "hold" | "back";

export interface Tongue {
  readonly phase: TonguePhase;
  /** How far out the tip is (0 when idle). */
  readonly len: number;
  /** Steps left holding fully out. */
  readonly hold: number;
  /** True once this shot has scored (a catch or a blow), so it cannot score twice. */
  readonly scored: boolean;
}

export interface Frog {
  readonly x: number;
  /** Where the frog is sliding to. */
  readonly targetX: number;
  readonly tongue: Tongue;
  /** Steps until the next shot is allowed (counts down once the tongue is back). */
  readonly cooldown: number;
  /** Steps left stunned: no sliding and no shooting. */
  readonly stun: number;
}

export interface Fly extends Mover {
  /** Steps until the next change of heading. */
  readonly turnIn: number;
  /** Steps until the fly is back after a catch; 0 while it is out in the meadow. */
  readonly respawn: number;
}

export interface FrogState {
  readonly tick: number;
  readonly frogs: PerSeat<Frog>;
  readonly fly: Fly;
  readonly points: PerSeat<number>;
  /** The seat processed first when both act in the same step. */
  readonly first: Seat;
  /** The winner, "draw", or null while the match runs. */
  readonly result: Seat | "draw" | null;
}

/** One frog as a seat sees it (meadow turned so the seat sits at the bottom). */
export interface FrogView {
  readonly x: number;
  readonly targetX: number;
  readonly phase: TonguePhase;
  readonly len: number;
  readonly hold: number;
  /** The tongue tip, in the seat's frame. */
  readonly tip: Point;
  readonly cooldown: number;
  readonly stun: number;
  /** Whether a shoot is legal for this frog now. */
  readonly ready: boolean;
}

export interface FlyView extends Mover {
  readonly present: boolean;
  readonly respawn: number;
}

/** All of it is public. Positions are in the seat's own frame: its frog at the bottom, the rival at the top. */
export interface FrogFliesView {
  readonly you: Seat;
  readonly tick: number;
  readonly me: FrogView;
  readonly rival: FrogView;
  readonly fly: FlyView;
  readonly points: { readonly you: number; readonly rival: number };
  readonly result: Seat | "draw" | null;
}
