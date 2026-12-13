import {
  type DecodeResult,
  dailySeedFor,
  decodeInts,
  encodeInts,
  type GameCore,
  replayWith,
} from "@web-games/arcade-contract";
import { DIRECTION_COUNT } from "./elements";
import {
  applyMove,
  bestOf,
  type ForgeEvent,
  isOver,
  legalMoves,
  type Move,
  newGame,
  type State,
  scoreOf,
} from "./game";
import { emptySave, SAVE_VERSION, type Save, validateSave } from "./save";

export const version = "0.1.0";
export const GAME_ID = "element-forge";

export type { Merge, Slide, Travel } from "./board";
export { emptyCells, LINES, slide, slidingDirections } from "./board";
export type { Element } from "./elements";
export {
  BOARD_SIZE,
  BOOK_MASK,
  CATALYST,
  CATALYST_CAP_BONUS,
  CATALYST_EVERY,
  CELL_COUNT,
  DIRECTION_COUNT,
  DOWN,
  ELEMENT_COUNT,
  ELEMENTS,
  EMPTY,
  isCatalyst,
  isMaterial,
  LEFT,
  RIGHT,
  SAND_ONE_IN,
  TOP_TIER,
  tierOf,
  UNDO_LIMIT,
  UP,
} from "./elements";
export type { ForgeEvent, Move, State } from "./game";
export {
  applyMove,
  bestOf,
  hasWon,
  isOver,
  legalMoves,
  movesUntilCatalyst,
  newGame,
  scoreOf,
} from "./game";
export type { Save } from "./save";
export {
  bookTiers,
  emptySave,
  mergeSaves,
  newDiscoveries,
  recordGame,
  SAVE_MIGRATIONS,
  SAVE_VERSION,
  validateSave,
} from "./save";
export type { Run } from "./undo";
export { canUndo, playMove, startRun, undoMove } from "./undo";

type Options = Readonly<Record<string, never>>;

export const dailyOptions: Options = {};

export const encodeMoves = (moves: readonly Move[]): string => encodeInts(moves);
export const decodeMoves = (encoded: string): DecodeResult<Move> => {
  const ints = decodeInts(encoded);
  if (ints === null || ints.some((move) => move >= DIRECTION_COUNT)) {
    return { ok: false, error: "not an encoded move list" };
  }
  return { ok: true, moves: ints };
};

export const dailySeed = (utcDate: string): number => dailySeedFor(GAME_ID, utcDate);

export const core: GameCore<State, Move, Save, Options, ForgeEvent> = {
  gameId: GAME_ID,
  saveVersion: SAVE_VERSION,
  dailyOptions,
  newGame,
  applyMove,
  legalMoves,
  isOver,
  scoreOf,
  bestOf,
  replay: (seed, moves, options) => replayWith(core, seed, moves, options),
  encodeMoves,
  decodeMoves,
  emptySave,
  validateSave,
  dailySeed,
};

export const replay: typeof core.replay = (seed, moves, options) =>
  core.replay(seed, moves, options);
