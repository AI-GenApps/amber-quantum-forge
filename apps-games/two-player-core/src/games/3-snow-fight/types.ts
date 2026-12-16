import type { Point } from "../../input/geometry";
import type { AimInput } from "../../kits/aim/aim";
import type { Projectile } from "../../kits/aim/trajectory";
import type { PerSeat, Seat } from "../../match/seats";

/** `aim` writes the pull (sent while dragging), `release` throws it, `cancel` drops it. */
export type SnowAction =
  | { readonly type: "aim"; readonly dx: number; readonly dy: number }
  | { readonly type: "release" }
  | { readonly type: "cancel" };

/** The pull vector in the thrower's frame, from the thrower to the finger. */
export interface Pull {
  readonly dx: number;
  readonly dy: number;
}

export type Stage = "aim" | "flight" | "beat" | "over";
export type ThrowEnd = "hit" | "ground" | "out" | "timeout";

/** The snow mound between the throwers, in the frame it is given for. */
export interface Mound {
  readonly center: number;
  readonly height: number;
  readonly halfWidth: number;
}

/** Everything a flight needs, in the thrower's own frame. */
export interface Frame {
  readonly mound: Mound;
  /** y of the thrower's base and of the rival's base. */
  readonly ownY: number;
  readonly rivalY: number;
  /** x of the rival's base; a bot may shift it to correct a miss. */
  readonly rivalX: number;
}

export interface Ball {
  readonly seat: Seat;
  readonly aim: AimInput;
  readonly shell: Projectile;
  /** Positions so far, in the thrower's frame. */
  readonly trail: readonly Point[];
}

/** A finished throw, in the thrower's frame. */
export interface ThrowRecord {
  readonly seat: Seat;
  readonly angle: number;
  readonly power: number;
  readonly end: ThrowEnd;
  readonly landing: Point;
  /** Health taken from the rival, and from the thrower by a ball that fell at their own feet. */
  readonly damage: number;
  readonly selfDamage: number;
}

/** A landing mark, in the world frame (seat 1's thrower at the left). */
export interface Mark {
  readonly x: number;
  readonly y: number;
  readonly seat: Seat;
}

export interface SnowState {
  readonly tick: number;
  readonly turn: Seat;
  /** Throws taken so far this round, skipped turns included. */
  readonly throws: PerSeat<number>;
  readonly health: PerSeat<number>;
  readonly stage: Stage;
  readonly stageTick: number;
  readonly pull: Pull | null;
  /** The mound in the world frame. */
  readonly mound: Mound;
  /** y of each thrower's base in the world frame. */
  readonly pads: PerSeat<number>;
  readonly ball: Ball | null;
  readonly marks: readonly Mark[];
  readonly last: ThrowRecord | null;
  readonly lastBy: PerSeat<ThrowRecord | null>;
  readonly winner: Seat | null;
  readonly draw: boolean;
}

/** A throw as one seat sees it, in that seat's frame. */
export interface ThrowView {
  readonly byYou: boolean;
  readonly end: ThrowEnd;
  readonly landing: Point;
  readonly angle: number;
  readonly power: number;
  readonly damage: number;
  readonly selfDamage: number;
}

export interface MarkView {
  readonly x: number;
  readonly y: number;
  readonly byYou: boolean;
}

/** The arena as one seat sees it: own thrower left, rival right. Nothing is hidden. */
export interface SnowView {
  readonly you: Seat;
  readonly turn: Seat;
  readonly yourTurn: boolean;
  readonly stage: Stage;
  readonly tick: number;
  /** Steps since the stage began. */
  readonly stageAge: number;
  /** Steps left to aim; 0 outside the aim stage. */
  readonly aimLeft: number;
  /** Throws taken by both seats, skipped turns included. */
  readonly throwNo: number;
  readonly throws: PerSeat<number>;
  readonly health: PerSeat<number>;
  readonly frame: Frame;
  readonly own: Point;
  readonly rival: Point;
  /** The seat to move sees its own pull and preview; nobody else's. */
  readonly pull: Pull | null;
  readonly aim: AimInput | null;
  readonly preview: readonly Point[];
  readonly ball: Point | null;
  readonly trail: readonly Point[];
  readonly marks: readonly MarkView[];
  readonly last: ThrowView | null;
  readonly lastOwn: ThrowView | null;
  readonly winner: Seat | null;
  readonly draw: boolean;
}
