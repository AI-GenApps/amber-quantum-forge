export const version = "0.2.0";

export { activeRows, isFrozenCell, tileValue } from "./board";
export {
  core,
  dailyOptions,
  dailySeed,
  decodeMoves,
  encodeMoves,
  GAME_ID,
  replay,
  resumeRun,
  validateSave,
} from "./core";
export {
  applyMove,
  bestOf,
  isOver,
  isWon,
  legalMoves,
  newGame,
  scoreOf,
  swipesUntilRise,
} from "./game";
export { emptySave, MAX_DAILY_ENTRIES, MIGRATIONS, SAVE_VERSION } from "./save";
export type {
  GameOverEvent,
  MergeEvent,
  Move,
  Options,
  Save,
  SavedRun,
  SlideEvent,
  SpawnEvent,
  State,
  TideEvent,
  TideRecedeEvent,
  TideRiseEvent,
} from "./types";
export {
  CELLS,
  MAX_TIDE,
  MAX_TIER,
  MOVES,
  RECEDE_TIER,
  SIZE,
  SPAWN_HIGH_ONE_IN,
  TIDE_PERIOD,
  WIN_TIER,
} from "./types";
