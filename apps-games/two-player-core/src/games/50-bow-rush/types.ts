import type { PerSeat, Seat } from "../../match/seats";

export type BowAction =
  | { readonly type: "draw"; readonly x: number }
  | { readonly type: "release" }
  | { readonly type: "cancel" };

export interface Disc {
  readonly row: number;
  readonly x: number;
  /** 1 drifts right, -1 left. */
  readonly dir: 1 | -1;
  readonly alive: boolean;
  /** Step at which a popped disc returns. */
  readonly respawnAt: number;
  /** How many times this row has respawned; indexes the shared schedule. */
  readonly spawns: number;
}

export interface Arrow {
  readonly x: number;
  /** Distance flown above the bow. */
  readonly flown: number;
}

export interface Lane {
  readonly bowX: number;
  /** Step the current draw began (never before a lockout ended), or null when not drawing. */
  readonly drawStart: number | null;
  /** The bow cannot fire before this step (reload). */
  readonly readyAt: number;
  /** Draws cannot begin before this step (fizzle lockout). */
  readonly lockUntil: number;
  readonly arrow: Arrow | null;
  readonly discs: readonly Disc[];
  readonly targets: number;
  /** Arrows fired plus fizzles: a counter that changes with every release. */
  readonly shots: number;
  readonly hits: number;
}

export interface BowState {
  readonly tick: number;
  readonly goal: number;
  /** Seeds the lane schedule shared by both seats. */
  readonly schedule: number;
  /** The seat processed first within a step, so it wins a same-step tie. */
  readonly firstSeat: Seat;
  readonly lanes: PerSeat<Lane>;
  readonly winner: Seat | null;
}

/** What a seat sees: its own lane and the target counts of both seats. */
export interface BowView {
  readonly you: Seat;
  readonly tick: number;
  readonly goal: number;
  readonly targets: PerSeat<number>;
  readonly bowX: number;
  readonly discs: readonly Disc[];
  readonly arrow: Arrow | null;
  /** The finger is down and the draw has begun. */
  readonly drawing: boolean;
  /** Steps drawn, 0 to the load time. */
  readonly drawSteps: number;
  /** A release now would fire an arrow. */
  readonly loaded: boolean;
  /** In the lockout after a fizzle. */
  readonly locked: boolean;
  readonly shots: number;
  readonly hits: number;
  readonly winner: Seat | null;
}
