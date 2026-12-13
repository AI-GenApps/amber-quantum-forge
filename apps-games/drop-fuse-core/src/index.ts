import { dailySeedFor, type GameCore } from "@web-games/arcade-contract";
import { decodeMoves, encodeMoves } from "./moves";
import { replay } from "./replay";
import { applyMove, bestOf, isOver, landingRow, legalMoves, newGame, scoreOf } from "./rules";
import { emptySave, SAVE_VERSION, validateSave } from "./save";
import type { DropFuseEvent, Move, Options, Save, State } from "./types";

export const version = "0.1.0";
export const GAME_ID = "drop-fuse";

export const dailyOptions: Options = {};

/** The seed of the daily board of a UTC date; throws `RangeError` for a bad date. */
export const dailySeed = (utcDate: string): number => dailySeedFor(GAME_ID, utcDate);

export const core: GameCore<State, Move, Save, Options, DropFuseEvent> = {
  gameId: GAME_ID,
  saveVersion: SAVE_VERSION,
  dailyOptions,
  newGame,
  applyMove,
  legalMoves,
  isOver,
  scoreOf,
  bestOf,
  replay,
  encodeMoves,
  decodeMoves,
  emptySave,
  validateSave,
  dailySeed,
};

export { fusedTier, fusePoints } from "./board";
export {
  COLS,
  DROP_POINTS,
  MAX_CHAIN,
  MAX_JUMP,
  MAX_TIER,
  QUEUE_LENGTH,
  ROWS,
  SPAWN_WEIGHTS,
  WIN_TIER,
} from "./constants";
export { migrateSave, SAVE_MIGRATIONS, type SaveMigration } from "./save";
export { spawnCap } from "./spawn";
export type {
  Cell,
  ChainEvent,
  CurrentGame,
  DailyRecord,
  DropEvent,
  DropFuseEvent,
  Fall,
  FuseEvent,
  GameOverEvent,
  MilestoneEvent,
  Move,
  Options,
  OverflowEvent,
  Save,
  SettleEvent,
  State,
  WinEvent,
} from "./types";
export {
  applyMove,
  bestOf,
  decodeMoves,
  emptySave,
  encodeMoves,
  isOver,
  landingRow,
  legalMoves,
  newGame,
  replay,
  SAVE_VERSION,
  scoreOf,
  validateSave,
};
