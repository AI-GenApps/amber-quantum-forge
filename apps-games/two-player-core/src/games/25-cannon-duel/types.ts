import type { Point } from "../../input/geometry";
import type { Projectile } from "../../kits/aim/trajectory";
import type { Wind, WindReading } from "../../kits/aim/wind";
import type { PerSeat, Seat } from "../../match/seats";

/** The one action: lock the running bar. First stop locks the angle, second locks power and fires. */
export type CannonAction = { readonly type: "stop" };

export type Stage = "angle" | "power" | "flight" | "beat" | "over";
export type ShotEnd = "hit" | "ground" | "out" | "timeout";

/** A hill between the cannons. Heights are units above the ground line. */
export interface Ridge {
  readonly center: number;
  readonly height: number;
  readonly halfWidth: number;
}

/** What a shooter's flight needs: the ridge and wind as seen in the shooter's own frame. */
export interface ShotFrame {
  readonly ridge: Ridge;
  /** Wind acceleration, positive toward the rival (to the right in the shooter's frame). */
  readonly wind: number;
}

export interface Flight {
  readonly seat: Seat;
  readonly angle: number;
  readonly power: number;
  /** The shell and its path, in the shooter's frame. */
  readonly shell: Projectile;
  readonly trail: readonly Point[];
}

/** A finished shot, in the shooter's frame. */
export interface ShotRecord {
  readonly seat: Seat;
  readonly angle: number;
  readonly power: number;
  readonly end: ShotEnd;
  readonly landing: Point;
  readonly path: readonly Point[];
}

export interface CannonState {
  /** Steps played this round. */
  readonly tick: number;
  /** The seat shooting now, or next. */
  readonly turn: Seat;
  readonly shots: PerSeat<number>;
  readonly stage: Stage;
  /** Step at which the stage began; a bar restarts then. */
  readonly stageTick: number;
  readonly angle: number | null;
  readonly power: number | null;
  /** In the world frame: seat 1's cannon at the left, seat 2's at the right. */
  readonly ridge: Ridge;
  readonly wind: Wind;
  readonly flight: Flight | null;
  /** x (world frame) of each landed miss, kept for the rest of the round. */
  readonly craters: readonly number[];
  readonly last: ShotRecord | null;
  readonly lastBy: PerSeat<ShotRecord | null>;
  readonly winner: Seat | null;
  readonly draw: boolean;
}

/** A shot as one seat sees it, everything in that seat's own frame. */
export interface ShotView {
  readonly byYou: boolean;
  readonly end: ShotEnd;
  readonly landing: Point;
  readonly angle: number;
  readonly power: number;
  readonly path: readonly Point[];
}

/** Nothing is hidden: the view is the arena as one seat sees it, own cannon at the left. */
export interface CannonView {
  readonly you: Seat;
  readonly turn: Seat;
  readonly yourTurn: boolean;
  readonly stage: Stage;
  readonly tick: number;
  /** Steps since the stage began. */
  readonly stageAge: number;
  /** Shots taken so far this round by both seats. */
  readonly shotNo: number;
  readonly shots: PerSeat<number>;
  readonly ridge: Ridge;
  /** Wind acceleration in this seat's frame, positive blows to the right. */
  readonly wind: number;
  readonly windReading: WindReading;
  readonly own: Point;
  readonly rival: Point;
  /** Running bar marker, 0 to 1, during the angle and power stages. */
  readonly marker: number | null;
  readonly angle: number | null;
  readonly power: number | null;
  readonly shell: Point | null;
  readonly trail: readonly Point[];
  readonly craters: readonly number[];
  readonly last: ShotView | null;
  readonly lastOwn: ShotView | null;
  readonly winner: Seat | null;
  readonly draw: boolean;
}
