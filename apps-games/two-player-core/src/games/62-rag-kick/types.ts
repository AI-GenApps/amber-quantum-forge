import type { PerSeat, Seat } from "../../match/seats";

/** A position and a velocity: x along the field, y up from the ground. */
export interface Mover {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
}

export type PartName = "leg" | "body" | "head";

/** One avatar in the world frame. Its feet are at (x, h). */
export interface Avatar {
  readonly x: number;
  /** Height of the feet above the ground, and their vertical speed. */
  readonly h: number;
  readonly vh: number;
  /** Steps since the hop began, or null on the ground. */
  readonly hop: number | null;
  /** World direction of the hop (-1 or 1), 0 when not hopping. */
  readonly wdir: number;
  /** Steps of landing recovery left. */
  readonly recover: number;
  /** Steps until each part can hit the ball again. */
  readonly cool: Readonly<Record<PartName, number>>;
}

/** `dir` is 1 to hop toward the rival's end and -1 to hop back; `seat`, when given, must be the sender. */
export interface HopAction {
  readonly type: "hop";
  readonly seat?: Seat;
  readonly dir: 1 | -1;
}

export type RagAction = HopAction;

export interface RagState {
  /** Steps played this round. */
  readonly tick: number;
  readonly ball: Mover;
  readonly avatars: PerSeat<Avatar>;
  /** The seat that scored, "draw" for a round with no goal, or null while the round runs. */
  readonly result: Seat | "draw" | null;
}

/** An avatar as its own seat sees it: x grows toward the rival's end. */
export interface AvatarView extends Avatar {
  /** The leg's angle from hanging down, in degrees (0 when not swinging). */
  readonly leg: number;
  readonly swinging: boolean;
  readonly canHop: boolean;
}

/** What a seat sees, all public, in its own frame. */
export interface RagView {
  readonly you: Seat;
  readonly tick: number;
  /** Steps left on the round clock. */
  readonly left: number;
  readonly me: AvatarView;
  readonly rival: AvatarView;
  readonly ball: Mover;
  readonly result: Seat | "draw" | null;
}
