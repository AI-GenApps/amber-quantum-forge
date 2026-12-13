import type { GameEvent, VersionedSave } from "@web-games/arcade-contract";

/** A move is the column (0 to COLS - 1) the next tile is dropped into. */
export type Move = number;

/** Plain JSON, immutable. `cols[c]` lists the tiers of column c from the bottom up. */
export interface State {
  readonly rng: number;
  readonly cols: readonly (readonly number[])[];
  /** `queue[0]` is the tile the next move drops; the rest is the preview. */
  readonly queue: readonly number[];
  readonly score: number;
  readonly moves: number;
  /** Highest tier ever on the board (the game's "best"). */
  readonly highest: number;
  /** Longest chain (links in one move) of this game. */
  readonly bestChain: number;
  /** Links of the last move's chain (0 when it fused nothing). */
  readonly lastChain: number;
  readonly won: boolean;
  readonly over: boolean;
}

export type Options = Readonly<Record<string, never>>;

export interface Cell {
  readonly col: number;
  readonly row: number;
}

export interface Fall {
  readonly col: number;
  readonly from: number;
  readonly to: number;
  readonly tier: number;
}

export interface DropEvent extends GameEvent {
  readonly type: "drop";
  readonly column: number;
  readonly row: number;
  readonly tier: number;
}

/** One group of equal tiles fusing into `toTier` at `at` (cells are listed bottom row first). */
export interface FuseEvent extends GameEvent {
  readonly type: "fuse";
  readonly link: number;
  readonly multiplier: number;
  readonly tier: number;
  readonly toTier: number;
  readonly size: number;
  readonly cells: readonly Cell[];
  readonly at: Cell;
  readonly points: number;
}

/** The tiles that fell after the fuses of `link` (gravity). */
export interface SettleEvent extends GameEvent {
  readonly type: "settle";
  readonly link: number;
  readonly falls: readonly Fall[];
}

export interface ChainEvent extends GameEvent {
  readonly type: "chain";
  readonly links: number;
  readonly points: number;
}

export interface MilestoneEvent extends GameEvent {
  readonly type: "milestone";
  readonly tier: number;
}

export interface OverflowEvent extends GameEvent {
  readonly type: "overflow";
  readonly column: number;
  readonly tier: number;
}

export interface WinEvent extends GameEvent {
  readonly type: "win";
}

export interface GameOverEvent extends GameEvent {
  readonly type: "gameOver";
  readonly score: number;
}

export type DropFuseEvent =
  | DropEvent
  | FuseEvent
  | SettleEvent
  | ChainEvent
  | MilestoneEvent
  | OverflowEvent
  | WinEvent
  | GameOverEvent;

/** The classic game in progress, stored as its seed and encoded moves (resumed by replay). */
export interface CurrentGame {
  readonly seed: number;
  readonly moves: string;
}

export interface DailyRecord {
  readonly date: string;
  readonly score: number;
  readonly best: number;
}

export interface Save extends VersionedSave {
  readonly bestScore: number;
  readonly highestTier: number;
  readonly longestChain: number;
  readonly gamesPlayed: number;
  /** The player's last daily result (UTC date), or null. */
  readonly daily: DailyRecord | null;
  readonly current: CurrentGame | null;
}
