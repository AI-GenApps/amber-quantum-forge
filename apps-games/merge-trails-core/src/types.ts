import type { GameEvent } from "@web-games/arcade-contract";

/** Swipe direction: 0 up, 1 right, 2 down, 3 left. A move is exactly this integer. */
export type Move = number;
export const DIRECTIONS = [0, 1, 2, 3] as const;
export const DIRECTION_COUNT = 4;

/**
 * One board cell as an integer, so a board is a flat `number[]` and a state stays plain JSON.
 * 1..MAX_TIER are tier tiles; the rest are special cells.
 */
export const EMPTY = 0;
export const MAX_TIER = 12;
/** A key tile: slides like a tile, never merges with a tile, opens a lock it is pushed into. */
export const KEY = 13;
/** Immovable for ever. */
export const STONE = 20;
/** Frozen cell: blocks like a stone until a merge happens next to it, then it melts to empty. */
export const ICE = 21;
/** Blocks like a stone until a key tile is pushed into it, then both vanish. */
export const LOCK = 22;

export const isTier = (cell: number): boolean => cell >= 1 && cell <= MAX_TIER;
export const isObstacle = (cell: number): boolean => cell >= STONE;

export type GameMode = "level" | "endless" | "daily";
export type BoardSize = 4 | 5;

/** Options of `newGame`; every field is optional (default: a 4x4 endless game). */
export type Options = Readonly<{
  mode?: GameMode;
  /** 1..LEVEL_COUNT, only for mode "level". */
  level?: number;
  /** 4 or 5, only for mode "endless" (levels carry their own size, the daily board is 5x5). */
  size?: number;
}>;

export type Status = "playing" | "won" | "stuck" | "outOfMoves";

export interface State {
  readonly mode: GameMode;
  /** 1..40 in level mode, 0 otherwise. */
  readonly level: number;
  readonly size: number;
  /** size*size cell codes, row-major, index 0 is the top-left corner. */
  readonly cells: readonly number[];
  readonly rng: number;
  /** Effective swipes played (a swipe that changes nothing is illegal and never counted). */
  readonly moves: number;
  readonly score: number;
  /** Highest tier that has been on the board. */
  readonly best: number;
  readonly status: Status;
  /** 0 until a level is won, then 1..3 (always 0 in endless and daily). */
  readonly stars: number;
}

export type Goal =
  | { readonly kind: "tier"; readonly tier: number }
  | { readonly kind: "ice" }
  | { readonly kind: "score"; readonly score: number };

/** The numbers that drive one game; levels carry their own, endless and daily share fixed ones. */
export interface Rules {
  readonly goal: Goal | null;
  readonly moveLimit: number;
  /** A tile spawns after every `spawnEvery`-th move; 0 never spawns. */
  readonly spawnEvery: number;
  readonly spawnTiers: readonly number[];
  /** Stars: finish within `[three, two]` moves for 3 or 2 stars, otherwise 1. */
  readonly stars: readonly [number, number] | null;
}

export type TrailEvent =
  | { readonly type: "slide"; readonly from: number; readonly to: number; readonly tier: number }
  | {
      readonly type: "merge";
      readonly cell: number;
      readonly tier: number;
      readonly points: number;
      readonly from: readonly number[];
    }
  | { readonly type: "iceBreak"; readonly cell: number }
  | { readonly type: "lockOpen"; readonly cell: number; readonly keyFrom: number }
  | { readonly type: "spawn"; readonly cell: number; readonly tier: number }
  | { readonly type: "won"; readonly stars: number }
  | { readonly type: "lost"; readonly reason: "stuck" | "outOfMoves" };

export type { GameEvent };

/** Points: a merge into tier t pays this, an ice cell and a lock pay a flat bonus. */
export const mergePoints = (tier: number): number => 3 * 2 ** (tier - 1);
export const ICE_POINTS = 10;
export const LOCK_POINTS = 30;
/** Endless and daily stop here (keeps an encoded game far below the 20 000 character limit). */
export const MOVE_CAP = 5000;
