export const version = "0.1.0";

export { cloneBattle, createBattle, hashBattle, liveGlims } from "./battle";
export type { BotKind } from "./bots";
export { createBot, playBot, SAMPLE_TICKS, SWAP_PERIOD, SWEEP_PERIOD, triangle } from "./bots";
export * from "./constants";
export {
  applyMove,
  bestOf,
  campaignSeed,
  core,
  DAILY_OPTIONS,
  dailySeed,
  isOver,
  legalMoves,
  levelOptions,
  newGame,
  type Options,
  replay,
  resolveOptions,
  runMove,
  scoreOf,
  verifyClaim,
} from "./core";
export {
  BUILDING_INFO,
  BUILDINGS,
  type BuildingId,
  baseCoins,
  buildingCost,
  CHAMPION_INFO,
  coinsFor,
  dailyCoins,
  dailyGems,
  expectedLoadout,
  FIRST_CLEAR_TOTAL,
  gemsFor,
  isBossLevel,
  rawCoins,
  SKIN_GEMS,
  TRACK_COST,
  TRACKS,
  type TrackId,
  totalSinks,
  trackCost,
} from "./economy";
export { LEVELS, levelOf, levelSeed } from "./levels";
export { dailyChampion, dailyLoadout, generateDaily, generateLevel } from "./levels/daily";
export { budgetOf, parOf, towerHitsOf } from "./levels/define";
export { validateLevel } from "./levels/validate";
export {
  DAILY_LOADOUT,
  EMPTY_LOADOUT,
  FIRE_INTERVALS,
  isLoadout,
  MAX_BUILDING_LEVEL,
  MAX_TRACK_LEVEL,
  startCrowdOf,
  statsOf,
} from "./loadout";
export {
  decodeMoves,
  encodeMoves,
  inputOf,
  isMove,
  type Move,
  packMove,
  recordMoves,
  unpackMove,
} from "./moves";
export {
  buyBuilding,
  buyChampion,
  buySkin,
  buyTrack,
  completeDaily,
  completeLevel,
  dailyReward,
  equipChampion,
  equipSkin,
  highestCleared,
  isLevelUnlocked,
  loadoutOf,
  mergeSaves,
  nextBestUpgrade,
  type Purchase,
  totalStars,
} from "./progress";
export { resultOf } from "./result";
export {
  emptySave,
  MAX_DAILY_HISTORY,
  MIGRATIONS,
  migrateSave,
  SAVE_VERSION,
  type Save,
  type Settings,
  validateSave,
} from "./save";
export { aimToX, starsOf, step } from "./step";
export * from "./types";
