import type { PerSeat, Seat } from "../../match/seats";
import type { WIND_LEVELS } from "./constants";

/** One tap: the seat starts a hop (ignored, so refused, while it is hopping or recovering). */
export interface HopAction {
  readonly type: "hop";
  /** When given, must be the sender. */
  readonly seat?: Seat;
}

export type FlipAction = HopAction;

export type WindLevel = (typeof WIND_LEVELS)[number];

/** `dir` 1 blows toward larger x, -1 toward smaller x (the mat frame, seat 1 on the left). */
export interface Wind {
  readonly level: WindLevel;
  readonly dir: 1 | -1;
}

/** How a wrestler lost the round: a fall beyond 80 degrees, a hop landed on its head, or off the mat. */
export type DownReason = "fall" | "head" | "drop";

export interface Wrestler {
  readonly x: number;
  /** Degrees; positive leans back (away from the rival), negative leans toward it. */
  readonly lean: number;
  /** Steps left in the hop in the air (0: on the mat). */
  readonly hop: number;
  /** Steps left of the landing recovery. */
  readonly recover: number;
  /** Steps left before this wrestler's landing resolves into a shove (0: none waiting). */
  readonly pending: number;
  /** Whether the landing waiting to resolve was within shoving gap. */
  readonly contact: boolean;
  readonly down: DownReason | null;
}

export interface FlipState {
  readonly tick: number;
  readonly wrestlers: PerSeat<Wrestler>;
  readonly wind: Wind;
  /** The round winner, "draw" when both went down in one step, null while it runs. */
  readonly result: Seat | "draw" | null;
}

export interface WrestlerView {
  readonly x: number;
  readonly lean: number;
  readonly hop: number;
  readonly recover: number;
  readonly down: DownReason | null;
  /** True when a tap would start a hop now. */
  readonly free: boolean;
}

/** In the viewing seat's frame: it stands on the left and faces right, and the wind direction is turned with it. */
export interface FlipView {
  readonly you: Seat;
  readonly tick: number;
  readonly me: WrestlerView;
  readonly rival: WrestlerView;
  readonly wind: Wind;
  /** Degrees per second the wind adds to the lean of a wrestler it pushes back (0 when there is none). */
  readonly windRate: number;
  /** The ends of the mat, shrinking after 25 s. */
  readonly mat: { readonly left: number; readonly right: number };
  readonly result: Seat | "draw" | null;
}
