import { core } from "@web-games/element-forge-core";
import type { SavedRun } from "./types";

export interface RunInfo {
  readonly score: number;
  readonly moves: number;
  readonly tier: number;
}

/** Score, move count and best element of a stored run, without rebuilding a whole session. */
export const decodeRun = (run: SavedRun): RunInfo => {
  const decoded = core.decodeMoves(run.moves);
  const moves = decoded.ok ? decoded.moves : [];
  const replay = core.replay(run.seed, moves);
  return { score: replay.score, moves: replay.movesCount, tier: replay.best };
};
