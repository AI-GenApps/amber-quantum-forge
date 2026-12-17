import type { PerSeat, Seat } from "../../match/seats";

/** Which side of the trunk a segment has a branch on. */
export type Branch = "none" | "left" | "right";
export type Side = "left" | "right";

/** Segments in each seat's tree. */
export const TREE_SEGMENTS = 25;
/** A hit seat is stunned for 1.0 s (60 fixed steps) and its taps are ignored. */
export const STUN_STEPS = 60;
/** At most one accepted chop per seat every 4 steps: 15 chops a second. */
export const CHOP_GAP = 4;
/** A round is guarded to 60 s; after that the seat with more segments chopped wins. */
export const ROUND_CAP = 3600;
/** The segments `view` lists: the one at head height and the five above it. */
export const VIEW_SEGMENTS = 6;

export interface ChopAction {
  readonly type: "chop";
  readonly side: Side;
}

export interface TimberState {
  /** Fixed steps played in this round. */
  readonly tick: number;
  /** Each seat's own tree, bottom segment first. Both start identical; a hit knocks a branch off. */
  readonly trees: PerSeat<readonly Branch[]>;
  /** Segments chopped per seat; the tree is felled at `TREE_SEGMENTS`. */
  readonly chopped: PerSeat<number>;
  /** Which side of the trunk each woodcutter stands on. */
  readonly side: PerSeat<Side>;
  /** Steps of stun left per seat. */
  readonly stun: PerSeat<number>;
  /** The step of each seat's last accepted chop. */
  readonly lastChop: PerSeat<number>;
  /** Branch hits taken per seat. */
  readonly hits: PerSeat<number>;
  /** Set when a tree falls or the guard runs out. */
  readonly winner: Seat | "draw" | null;
}

/** What one seat sees. `segments[0]` is at head height now; `segments[1]` comes down on the next chop. */
export interface TimberView {
  readonly you: Seat;
  readonly tick: number;
  readonly segments: readonly Branch[];
  readonly side: Side;
  readonly chopped: PerSeat<number>;
  readonly stun: number;
  /** Whether a chop from this seat counts right now (no stun, not capped, round open). */
  readonly ready: boolean;
  readonly winner: Seat | "draw" | null;
}
