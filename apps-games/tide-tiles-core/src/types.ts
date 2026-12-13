import type { GameEvent, VersionedSave } from "@web-games/arcade-contract";

/** Board edge. Cells are row-major indices 0..15, row 0 at the top, the tide rises from row 3. */
export const SIZE = 4;
export const CELLS = SIZE * SIZE;
/** The tide rises one row on every 8th swipe. */
export const TIDE_PERIOD = 8;
/** At most this many bottom rows are under water. */
export const MAX_TIDE = 2;
/** A merge that creates a tile of this tier or higher makes the tide recede one row. */
export const RECEDE_TIER = 6;
/** Tiles of the top tier do not merge any more (unreachable in practice). */
export const MAX_TIER = 15;
/** `isWon` is true once a tile of this tier exists; the run itself is endless. */
export const WIN_TIER = 10;
/** One spawn in this many is a tier-2 tile, the rest are tier 1. */
export const SPAWN_HIGH_ONE_IN = 10;

/** The four swipes: 0 up, 1 right, 2 down, 3 left. */
export type Move = 0 | 1 | 2 | 3;
export const MOVES: readonly Move[] = [0, 1, 2, 3];

export interface State {
  /** Generator state (see `rngFrom`); advances by one or two draws per spawn. */
  readonly rng: number;
  /** 16 cells, 0 is empty, otherwise the tier (1..MAX_TIER). Tile value is `2 ** tier`. */
  readonly board: readonly number[];
  /** Legal swipes played so far. */
  readonly swipes: number;
  /** Rows under water, counted from the bottom (0..MAX_TIDE). */
  readonly tide: number;
  readonly score: number;
  /** The highest tier ever on the board. */
  readonly top: number;
}

export type Options = Readonly<Record<string, never>>;

export interface SlideEvent extends GameEvent {
  readonly type: "slide";
  readonly from: number;
  readonly to: number;
}
export interface MergeEvent extends GameEvent {
  readonly type: "merge";
  readonly at: number;
  readonly tier: number;
  readonly points: number;
}
export interface SpawnEvent extends GameEvent {
  readonly type: "spawn";
  readonly at: number;
  readonly tier: number;
}
export interface TideRiseEvent extends GameEvent {
  readonly type: "tide-rise";
  readonly tide: number;
  /** Cells of tiles that were frozen by this rise. */
  readonly frozen: readonly number[];
}
export interface TideRecedeEvent extends GameEvent {
  readonly type: "tide-recede";
  readonly tide: number;
  /** Cells of tiles that were thawed by this recede. */
  readonly thawed: readonly number[];
}
export interface GameOverEvent extends GameEvent {
  readonly type: "game-over";
}
export type TideEvent =
  | SlideEvent
  | MergeEvent
  | SpawnEvent
  | TideRiseEvent
  | TideRecedeEvent
  | GameOverEvent;

/** A run in progress, kept as its seed and encoded swipes; resuming replays it. */
export interface SavedRun {
  readonly seed: number;
  readonly moves: string;
}

export interface Save extends VersionedSave {
  readonly bestScore: number;
  readonly bestTier: number;
  readonly gamesPlayed: number;
  readonly totalSwipes: number;
  /** Daily score by UTC date, the 60 most recent days. */
  readonly daily: Readonly<Record<string, number>>;
  readonly run: SavedRun | null;
}
