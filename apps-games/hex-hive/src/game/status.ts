import type { GameMode, History } from "@web-games/hex-hive-core";
import type { Pose } from "./reaction";
import type { GhostView, TileView } from "./tiles";
/** A burst of celebration on a cell: a merge of a high tier or a new highest tile. */
export interface BurstView {
  readonly cell: number;
  readonly tier: number;
  readonly big: boolean;
}

export interface Outcome {
  readonly mode: GameMode;
  readonly date: string | null;
  readonly score: number;
  readonly bestTier: number;
  readonly moves: number;
  readonly won: boolean;
  readonly newBestScore: boolean;
  readonly newBestTier: boolean;
  readonly streak: number;
}

export interface SessionState {
  readonly mode: GameMode;
  readonly seed: number;
  readonly date: string | null;
  readonly history: History;
  readonly tiles: readonly TileView[];
  readonly ghosts: readonly GhostView[];
  readonly bursts: readonly BurstView[];
  /** Counts every change of the tiles; the board animates when it changes. */
  readonly seq: number;
  readonly over: boolean;
  readonly pose: Pose;
  readonly won: boolean;
  /** True from the move that made the queen until the player dismisses the win sheet. */
  readonly winPending: boolean;
  readonly outcome: Outcome | null;
}
