import type { PerSeat, Seat } from "../../match/seats";

/** One tap, one jump. The seat is the sender. */
export interface JumpAction {
  readonly type: "jump";
}

export interface Ball {
  readonly x: number;
  readonly y: number;
  /** Units per second. */
  readonly vx: number;
  readonly vy: number;
}

export interface JumpState {
  /** Steps since take-off; 0 when on the ground. */
  readonly air: number;
  /** Landing recovery steps left. */
  readonly recover: number;
}

export type CourtEvent = "jump" | "hit" | "bounce" | "net" | "point" | "serve";

export interface CourtState {
  readonly tick: number;
  readonly score: PerSeat<number>;
  readonly jumps: PerSeat<JumpState>;
  /** Steps before this seat's racket can hit again. */
  readonly cooldown: PerSeat<number>;
  readonly ball: Ball;
  readonly phase: "serve" | "rally";
  /** Steps left in the serve pause. */
  readonly wait: number;
  readonly server: Seat;
  readonly lastHitter: Seat | null;
  /** Returns in the current rally (the serve is not counted). */
  readonly hits: number;
  readonly events: readonly CourtEvent[];
}

/** Everything is public: the court is one shared picture in the world frame. */
export interface CourtView {
  readonly you: Seat;
  readonly tick: number;
  readonly score: PerSeat<number>;
  readonly target: number;
  readonly phase: "serve" | "rally";
  readonly wait: number;
  readonly server: Seat;
  readonly lastHitter: Seat | null;
  readonly hits: number;
  readonly ball: Ball;
  readonly jumps: PerSeat<JumpState>;
  /** Racket head centre of each seat. */
  readonly rackets: PerSeat<number>;
  readonly net: { readonly x: number; readonly height: number };
  readonly events: readonly CourtEvent[];
}
