import type { PerSeat, Seat } from "../../match/seats";
import type { HazardKindName } from "./constants";

export interface JumpAction {
  readonly type: "jump";
}
export type StampedeAction = JumpAction;

export type HazardSide = "left" | "right";

/** A hazard, fixed by the seed: where it comes from, what it is and the step it reaches the runner. */
export interface Hazard {
  readonly id: number;
  readonly side: HazardSide;
  readonly kind: HazardKindName;
  /** The step its centre is over the runner. */
  readonly arrive: number;
  /** Points a second. */
  readonly speed: number;
}

export interface Runner {
  /** The step of the last jump, or null if it has not jumped. */
  readonly jumpAt: number | null;
  readonly alive: boolean;
  readonly cleared: number;
}

export interface StampedeState {
  readonly tick: number;
  readonly runners: PerSeat<Runner>;
  /** Hazards that are not yet cleared, in order of arrival. */
  readonly hazards: readonly Hazard[];
  readonly nextId: number;
  /** The step the next hazard to be made reaches the runner. */
  readonly nextArrive: number;
  readonly seed: number;
  readonly winner: Seat | "draw" | null;
}

export interface RunnerView {
  readonly alive: boolean;
  /** Height above the ground in points. */
  readonly height: number;
  readonly airborne: boolean;
  readonly canJump: boolean;
  readonly cleared: number;
}

export interface HazardView {
  readonly id: number;
  readonly side: HazardSide;
  readonly kind: HazardKindName;
  readonly speed: number;
  /** Steps until its centre is over the runner (negative once past). */
  readonly eta: number;
  /** Signed offset from the runner in points: negative on the left. */
  readonly x: number;
  /** True while only the arrow and dust show (it is not in the lane yet). */
  readonly telegraph: boolean;
}

export interface StampedeView {
  readonly you: Seat;
  readonly tick: number;
  readonly runners: PerSeat<RunnerView>;
  readonly hazards: readonly HazardView[];
  readonly winner: Seat | "draw" | null;
}
