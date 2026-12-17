import type { PerSeat, Seat } from "../../match/seats";

export interface Vec {
  readonly x: number;
  readonly y: number;
}

export type HullId = "puff" | "bun" | "snail" | "cub" | "wedge" | "shell";

/** What the pieces look like: critters for game 19, soft blobs for game 99. */
export type StackSkin = "critters" | "blobs";

/** The only difference between the games that share this engine. */
export interface StackConfig {
  readonly id: string;
  readonly skin: StackSkin;
  /** Mixed into the round seed so the two games deal different piece orders. */
  readonly seedSalt: number;
}

/** A piece lying in the world: pose, velocity and who dropped it. */
export interface Piece {
  readonly id: number;
  readonly hull: HullId;
  readonly owner: Seat;
  readonly x: number;
  readonly y: number;
  readonly angle: number;
  readonly vx: number;
  readonly vy: number;
  readonly w: number;
}

/** The piece waiting above the tower. `turns` counts 45 degree turns (0 to 7). */
export interface Hover {
  readonly hull: HullId;
  readonly x: number;
  readonly y: number;
  readonly targetX: number;
  readonly turns: number;
}

export type StackPhase = "turn" | "settle" | "done";

export type StackAction =
  | { readonly type: "slide"; readonly x: number }
  | { readonly type: "rotate" }
  | { readonly type: "drop" };

export type StackEvent = "slide" | "rotate" | "drop" | "land" | "fall" | "cap";

export interface StackState {
  readonly tick: number;
  readonly phase: StackPhase;
  /** The seat whose piece is hovering (turn) or was last dropped (settle). */
  readonly active: Seat;
  readonly pieces: readonly Piece[];
  readonly hover: Hover | null;
  /** Pieces dealt so far, including the hovering one; also the id of the next piece. */
  readonly dealt: number;
  /** Seed of the piece sequence (shared by both seats). */
  readonly sequence: number;
  readonly turnSteps: number;
  readonly settleSteps: number;
  readonly calmSteps: number;
  readonly dropped: PerSeat<number>;
  /** The seat that dropped last: it loses a fall that happens while its piece (or an older one) moves. */
  readonly lastDropper: Seat | null;
  /** Contact impulses carried from the last step (the physics' warm start). */
  readonly impulses: Readonly<Record<string, readonly [number, number]>>;
  /** The seat that sent a piece off the platform, once it happened. */
  readonly loser: Seat | null;
  /** True when the tower reached the cap without a fall (a drawn replay). */
  readonly capped: boolean;
  readonly events: readonly StackEvent[];
}

/** Everything is public, so both seats read the same view. */
export interface StackView {
  readonly you: Seat;
  readonly tick: number;
  readonly phase: StackPhase;
  readonly active: Seat;
  readonly pieces: readonly Piece[];
  readonly hover: Hover | null;
  readonly next: HullId;
  /** Which piece of the round is being placed (1-based), so a bot can tell turns apart. */
  readonly turn: number;
  readonly turnLeft: number;
  readonly dropped: PerSeat<number>;
  /** Y of the highest point of the tower (the platform top when it is empty). */
  readonly top: number;
  readonly loser: Seat | null;
  readonly capped: boolean;
  readonly events: readonly StackEvent[];
}
