export const version = "0.2.0";

export type { Axial, Direction } from "./board";
export {
  BOARD_RADIUS,
  CELL_COUNT,
  CELLS,
  cellCenter,
  cellIndex,
  DIRECTION_NAMES,
  DIRECTION_VECTORS,
  DIRECTIONS,
  isDirection,
  LINES,
  neighbor,
  rotateCell,
} from "./board";
export { core, dailySeed, GAME_ID } from "./core";
export type { HexEvent, HexHiveOptions, Move, State } from "./game";
export {
  applyMove,
  bestOf,
  dailyOptions,
  isOver,
  legalMoves,
  makeState,
  newGame,
  replay,
  scoreOf,
} from "./game";
export type { History } from "./history";
export { canUndo, play, startHistory, UNDO_LIMIT, undo } from "./history";
export { directionForKey, KEY_DIRECTIONS, swipeDirection } from "./input";
export { decodeMoves, encodeMoves } from "./moves";
export type {
  DailyResult,
  FinishedGame,
  GameMode,
  Resume,
  Save,
  Streak,
} from "./save";
export {
  emptySave,
  mergeSaves,
  recordFinishedGame,
  SAVE_VERSION,
  validateSave,
} from "./save";
export type { BoardSlide, LineSlide, TileMerge, TileMove } from "./slide";
export { slideBoard, slideLine } from "./slide";
export {
  MAX_TIER,
  SPAWN_TIER_TWO_ONE_IN,
  START_TILES,
  TIER_NAMES,
  tierName,
  tierValue,
  WIN_TIER,
} from "./tiers";
