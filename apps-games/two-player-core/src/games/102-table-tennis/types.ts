import type { PerSeat, Seat } from "../../match/seats";

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** A finger moves the racket (own frame, clamped by the core) or lets go. */
export type TennisAction =
  | { readonly type: "move"; readonly x: number; readonly y: number }
  | { readonly type: "release" };

export interface Ball extends Point {
  readonly vx: number;
  readonly vy: number;
  /** Turns the heading: positive one way, negative the other, 0 is straight. */
  readonly spin: number;
}

export interface Racket extends Point {
  /** Where the finger is (world frame, clamped to the seat's half and back zone). */
  readonly tx: number;
  readonly ty: number;
  /** Velocity over the last step, in units per second. */
  readonly vx: number;
  readonly vy: number;
  readonly held: boolean;
}

export type TennisPhase = "pause" | "rally" | "over";

export type TennisEvent = "hit" | "net" | "serve" | "point" | "out" | "stuck";

export interface TennisState {
  readonly tick: number;
  readonly phase: TennisPhase;
  readonly pauseLeft: number;
  readonly rackets: PerSeat<Racket>;
  /** The ball in play; null in the pause between points. */
  readonly ball: Ball | null;
  readonly points: PerSeat<number>;
  /** Points played, which decides who serves next. */
  readonly played: number;
  readonly server: Seat;
  readonly firstServer: Seat;
  readonly lastHitter: Seat | null;
  /** A racket cannot hit twice before the ball has crossed the net line. */
  readonly canHit: PerSeat<boolean>;
  readonly rallyHits: number;
  /** Steps since the last hit or net crossing. */
  readonly sinceHit: number;
  readonly lastPoint: Seat | null;
  readonly winner: Seat | "draw" | null;
  readonly events: readonly TennisEvent[];
}

export interface RacketView extends Point {
  readonly vx: number;
  readonly vy: number;
}

/** One seat's data in its own frame: its end line at the bottom, x growing to its right. */
export interface TennisView {
  readonly you: Seat;
  readonly tick: number;
  readonly phase: TennisPhase;
  readonly pauseLeft: number;
  readonly own: RacketView & { readonly held: boolean };
  readonly rival: RacketView;
  readonly ball: Ball | null;
  readonly points: PerSeat<number>;
  readonly targetPoints: number;
  readonly server: Seat;
  readonly lastHitter: Seat | null;
  /** Whether this seat's racket may hit the ball now. */
  readonly canHit: boolean;
  readonly rallyHits: number;
  readonly lastPoint: Seat | null;
  readonly events: readonly TennisEvent[];
}
