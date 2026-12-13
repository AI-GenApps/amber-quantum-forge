export const version = "0.2.0";

export { decodeMoves, encodeMoves } from "./codec";
export { core, dailySeed, GAME_ID, replay } from "./core";
export { DAILY_SIZE, generateDailyBoard } from "./daily-board";
export {
  applyMove,
  bestOf,
  DAILY_OPTIONS as dailyOptions,
  isOver,
  legalMoves,
  newGame,
  scoreOf,
  startLevel,
  stepWith,
} from "./game";
export type { History } from "./history";
export { canUndo, canUndoIn, pushHistory, startHistory, UNDO_DEPTH, undo } from "./history";
export type { LevelBase, LevelDef, LevelTuning } from "./levels";
export {
  allLevels,
  CHAPTER_NAMES,
  isLevelId,
  LEVEL_BASES,
  LEVEL_COUNT,
  LEVELS_PER_CHAPTER,
  levelDef,
  levelSeed,
} from "./levels";
export { cellToChar, parseRows, rowsOf } from "./levels/parse";
export { goalMet, highestTier, iceLeft, OPEN_RULES, rulesFor, starsFor } from "./rules";
export type { DailyRecord, EndlessRecord, LevelRecord, Save } from "./save";
export {
  emptySave,
  isLevelUnlocked,
  mergeSaves,
  progressOf,
  recordDaily,
  recordEndless,
  recordLevel,
  SAVE_VERSION,
  totalStars,
  validateSave,
} from "./save";
export type {
  BoardSize,
  GameMode,
  Goal,
  Move,
  Options,
  Rules,
  State,
  Status,
  TrailEvent,
} from "./types";
export {
  DIRECTIONS,
  EMPTY,
  ICE,
  ICE_POINTS,
  isObstacle,
  isTier,
  KEY,
  LOCK,
  LOCK_POINTS,
  MAX_TIER,
  MOVE_CAP,
  mergePoints,
  STONE,
} from "./types";
