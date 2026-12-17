import type { Point } from "../../input/geometry";
import type { AimInput } from "../../kits/aim/aim";
import type { PerSeat, Seat } from "../../match/seats";

/** "side": the course is a height-field seen side-on; "top": a flat table seen from above. */
export type Plane = "side" | "top";
/** "pull": drag back from the ball; "angle-power": a finger sets the angle, a held press charges. */
export type InputStyle = "pull" | "angle-power";
/** How a hole is scored: fewest strokes, a point per hole won, or points for few kicks. */
export type Scoring = "strokes" | "hole-points" | "kick-points";

/** A ground profile sampled every `SAMPLE_STEP` units from x = 0. y grows downwards. */
export interface SideCourse {
  readonly plane: "side";
  readonly name: string;
  readonly width: number;
  readonly height: number;
  readonly tee: number;
  readonly cup: number;
  readonly heights: readonly number[];
}

export interface Wall {
  readonly a: Point;
  readonly b: Point;
}
export interface Bumper extends Point {
  readonly r: number;
}
export interface SandPatch extends Point {
  readonly w: number;
  readonly h: number;
}
/** A kinematic bar sliding between `minX` and `maxX`, one full cycle per `period` steps. */
export interface Gate {
  readonly y: number;
  readonly halfWidth: number;
  readonly thickness: number;
  readonly minX: number;
  readonly maxX: number;
  readonly period: number;
}
export interface TopCourse {
  readonly plane: "top";
  readonly name: string;
  readonly width: number;
  readonly height: number;
  readonly tee: Point;
  readonly hole: Point;
  readonly walls: readonly Wall[];
  readonly bumpers: readonly Bumper[];
  readonly sand: readonly SandPatch[];
  readonly gate: Gate | null;
}
export type Course = SideCourse | TopCourse;

export interface SidePhysics {
  /** Launch speed at full power, units per second. */
  readonly maxSpeed: number;
  readonly gravity: number;
  readonly restitution: number;
  /** Rolling deceleration, units per second squared. */
  readonly friction: number;
  readonly restSpeed: number;
  /** How close to the cup centre a ball must pass to drop. */
  readonly cupReach: number;
  /** A ball faster than this skips over the cup. */
  readonly cupSpeed: number;
}
export interface TopPhysics {
  readonly maxSpeed: number;
  readonly friction: number;
  readonly restSpeed: number;
  readonly wallRestitution: number;
  readonly bumperRestitution: number;
  /** Friction multiplier on sand. */
  readonly sandFactor: number;
  readonly holeRadius: number;
  readonly holeSpeed: number;
}

interface ConfigBase {
  readonly id: string;
  readonly input: InputStyle;
  readonly scoring: Scoring;
  /** Holes of the match; the courses after them are for sudden death. */
  readonly matchHoles: number;
  readonly suddenDeath: number;
  /** Tries (strokes, kicks) each seat has on a hole. */
  readonly maxTries: number;
  /** Strokes counted for a hole that was not holed. */
  readonly missStrokes: number;
  /** Lead in total points that ends the match at once; 0 for none. */
  readonly earlyLead: number;
  /** Steps the result of a shot stays on screen. */
  readonly beatTicks: number;
  /** Launch angle limits in degrees above horizontal, or null for any direction. */
  readonly angleLimits: { readonly min: number; readonly max: number } | null;
}
export interface SideConfig extends ConfigBase {
  readonly plane: "side";
  readonly physics: SidePhysics;
  readonly courses: readonly SideCourse[];
}
export interface TopConfig extends ConfigBase {
  readonly plane: "top";
  readonly physics: TopPhysics;
  readonly courses: readonly TopCourse[];
}
export type PuttConfig = SideConfig | TopConfig;

/** A ball in motion. In grounded mode (side plane) it rolls along the ground. */
export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  grounded: boolean;
}

export type Shot = AimInput;
export type ShotEnd = "holed" | "rest" | "out" | "timeout";

export interface FlightState {
  readonly ball: Ball;
  readonly ticks: number;
  readonly anchor: Point;
  readonly lip: boolean;
  readonly nudged: boolean;
}

export interface ShotRecord {
  readonly seat: Seat;
  readonly angle: number;
  readonly power: number;
  readonly end: ShotEnd;
  /** The ball skipped over the cup at least once. */
  readonly lip: boolean;
  /** The core moved a stuck ball toward the hole. */
  readonly nudged: boolean;
  readonly from: Point;
  readonly to: Point;
}

export interface HoleResult {
  readonly used: PerSeat<number>;
  readonly holed: PerSeat<boolean>;
  /** Strokes counted for the hole (misses count `missStrokes`). */
  readonly strokes: PerSeat<number>;
  /** Points won on the hole. */
  readonly points: PerSeat<number>;
}

export type Stage = "aim" | "flight" | "beat" | "card" | "over";

/** The finger or pull in the seat frame, relative to the ball. */
export interface AimVector {
  readonly dx: number;
  readonly dy: number;
}

export interface PuttState {
  readonly config: PuttConfig;
  /** Steps played this round. */
  readonly tick: number;
  readonly hole: number;
  readonly courses: readonly Course[];
  readonly stage: Stage;
  readonly stageTick: number;
  /** The seat shooting now, or next. */
  readonly turn: Seat;
  readonly holeFirst: Seat;
  readonly lies: PerSeat<Point>;
  readonly used: PerSeat<number>;
  readonly holed: PerSeat<boolean>;
  readonly aim: AimVector | null;
  /** Step at which the press began (angle-power input), else null. */
  readonly holdTick: number | null;
  readonly flight: FlightState | null;
  /** The shot in flight. */
  readonly shot: Shot | null;
  readonly trail: readonly Point[];
  readonly last: ShotRecord | null;
  readonly lastBy: PerSeat<ShotRecord | null>;
  readonly history: readonly HoleResult[];
  /** Decided at the end of a hole, announced when its card ends. */
  readonly decision: Seat | "draw" | null;
  readonly winner: Seat | "draw" | null;
}

export type PuttAction =
  | { readonly type: "aim"; readonly dx: number; readonly dy: number }
  | { readonly type: "hold" }
  | { readonly type: "release" }
  | { readonly type: "cancel" };

export interface BallView extends Point {
  readonly holed: boolean;
}

/** Nothing is hidden. Both seats see the same course upright; the shell rotates the top copy. */
export interface PuttView {
  readonly you: Seat;
  readonly turn: Seat;
  readonly yourTurn: boolean;
  readonly stage: Stage;
  readonly tick: number;
  /** Steps since the stage began. */
  readonly stageAge: number;
  /** Steps left to aim, during the aim stage. */
  readonly timeLeft: number;
  /** 1-based hole number. */
  readonly holeNo: number;
  readonly holeCount: number;
  readonly suddenDeath: boolean;
  readonly course: Course;
  readonly balls: PerSeat<BallView>;
  readonly used: PerSeat<number>;
  readonly triesLeft: PerSeat<number>;
  readonly holed: PerSeat<boolean>;
  /** The pull or finger offset of the seat to move; null for the waiting seat. */
  readonly pull: AimVector | null;
  /** The armed shot and a short dotted preview of it, for the seat to move. */
  readonly shot: Shot | null;
  readonly preview: readonly Point[];
  readonly holding: boolean;
  /** Charge meter 0 to 1 while a press is held. */
  readonly charge: number | null;
  /** x of the sliding gate now, when the hole has one. */
  readonly gateX: number | null;
  readonly trail: readonly Point[];
  readonly last: ShotRecord | null;
  readonly lastOwn: ShotRecord | null;
  readonly history: readonly HoleResult[];
  readonly score: PerSeat<number>;
  readonly winner: Seat | "draw" | null;
}
