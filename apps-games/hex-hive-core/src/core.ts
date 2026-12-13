import { dailySeedFor, type GameCore, type Seed } from "@web-games/arcade-contract";
import {
  applyMove,
  bestOf,
  dailyOptions,
  type HexEvent,
  type HexHiveOptions,
  isOver,
  legalMoves,
  type Move,
  newGame,
  replay,
  type State,
  scoreOf,
} from "./game";
import { decodeMoves, encodeMoves } from "./moves";
import { emptySave, SAVE_VERSION, type Save, validateSave } from "./save";

export const GAME_ID = "hex-hive";

export const dailySeed = (utcDate: string): Seed => dailySeedFor(GAME_ID, utcDate);

export const core: GameCore<State, Move, Save, HexHiveOptions, HexEvent> = {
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
