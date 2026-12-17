import type { PerSeat, Seat } from "../../match/seats";

/** The only action: stop the needle now. One tap per seat per swing. */
export interface HammerAction {
  readonly type: "tap";
}

/** `swinging` the needles run, `result` both hits show for a beat, `done` the round is decided. */
export type HammerPhase = "swinging" | "result" | "done";

export interface HammerState {
  readonly tick: number;
  /** 1-based swing number: 1 to 3 are the regular swings, 4 and up are sudden death. */
  readonly swing: number;
  readonly phase: HammerPhase;
  /** Degrees travelled along the sweep, per seat. Seeded start phases differ between seats. */
  readonly pos: PerSeat<number>;
  /** Steps since the current swing began. */
  readonly elapsed: number;
  /** Hit score 0 to 100 of this swing once the seat has struck, else null. */
  readonly hits: PerSeat<number | null>;
  /** Needle angle where the seat struck, in degrees from straight up. */
  readonly stopAngles: PerSeat<number | null>;
  /** Sum of the hit scores of the swings that are over. */
  readonly totals: PerSeat<number>;
  /** Steps left of the result beat. */
  readonly beat: number;
  readonly winner: Seat | null;
}

/** What one seat sees: its own needle only; the rival's hit shows once the swing is over. */
export interface HammerView {
  readonly you: Seat;
  readonly tick: number;
  readonly swing: number;
  readonly sudden: boolean;
  /** Needle speed of this swing in degrees per second (the same for both seats). */
  readonly speed: number;
  readonly phase: HammerPhase;
  /** The seat's own needle angle; frozen at the strike angle after a tap. */
  readonly angle: number;
  readonly struck: boolean;
  readonly ownHit: number | null;
  /** Null until the swing is over. */
  readonly rivalHit: number | null;
  readonly totals: PerSeat<number>;
  readonly winner: Seat | null;
}
