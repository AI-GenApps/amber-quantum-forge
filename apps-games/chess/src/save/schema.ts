import { totalStars } from "@web-games/chess-core";
import type { SaveSchema } from "@web-games/kit";
import { isAppDesign } from "../design/types";
import { APP_THEME_IDS } from "../theme/appThemes";
import { readLastGameConfig } from "./config-sections";
import { defaultSave } from "./defaults";
import { asObject, isObject, readBool, readOneOf, readString } from "./fields";
import { readGame, readHistory } from "./game-sections";
import { migrateV1ToV2, migrateV2ToV3 } from "./migrations";
import {
  readDailyResults,
  readPuzzles,
  readRating,
  readStats,
  readStreak,
  readUnlocked,
} from "./sections";
import { readCrowns, readTraining } from "./training-sections";
import { type ChessSave, SAVE_KEY, SAVE_VERSION, type SaveSettings } from "./types";

export { defaultSave } from "./defaults";
export * from "./types";

const readSettings = (value: unknown, unlocked: ChessSave["unlocked"]): SaveSettings => {
  const input = asObject(value);
  const base = defaultSave().settings;
  const appDesign = isAppDesign(input.appDesign) ? input.appDesign : undefined;
  return {
    sound: readBool(input.sound, base.sound),
    music: readBool(input.music, base.music),
    haptics: readBool(input.haptics, base.haptics),
    reducedMotion: readBool(input.reducedMotion, base.reducedMotion),
    highContrast: readBool(input.highContrast, base.highContrast),
    matchAppTheme: readBool(input.matchAppTheme, base.matchAppTheme),
    ...(appDesign === undefined ? {} : { appDesign }),
    appTheme: readOneOf(input.appTheme, APP_THEME_IDS, base.appTheme),
    boardTheme: readOneOf(readString(input.boardTheme, ""), unlocked.boards, base.boardTheme),
    pieceSet: readOneOf(readString(input.pieceSet, ""), unlocked.pieces, base.pieceSet),
    showLegalMoves: readBool(input.showLegalMoves, base.showLegalMoves),
    showCoordinates: readBool(input.showCoordinates, base.showCoordinates),
    flipBoard: readBool(input.flipBoard, base.flipBoard),
    confirmMoves: readBool(input.confirmMoves, base.confirmMoves),
    autoQueen: readBool(input.autoQueen, base.autoQueen),
    showEvalBar: readBool(input.showEvalBar, base.showEvalBar),
  };
};

export const validateSave = (data: unknown): ChessSave => {
  const input = asObject(data);
  const puzzles = readPuzzles(input.puzzles);
  const unlocked = readUnlocked(input.unlocked, totalStars(puzzles));
  const daily = asObject(input.daily);
  return {
    settings: readSettings(input.settings, unlocked),
    rating: readRating(input.rating),
    stats: readStats(input.stats),
    puzzles,
    daily: { streak: readStreak(daily.streak), results: readDailyResults(daily.results) },
    unlocked,
    game: readGame(input.game),
    history: readHistory(input.history),
    onboardingDone: readBool(input.onboardingDone, false),
    crowns: readCrowns(input.crowns),
    lastGameConfig: readLastGameConfig(input.lastGameConfig),
    training: readTraining(input.training),
  };
};

export const parseSave = (data: unknown): ChessSave | null =>
  isObject(data) ? validateSave(data) : null;

export const saveSchema: SaveSchema<ChessSave> = {
  key: SAVE_KEY,
  version: SAVE_VERSION,
  defaults: defaultSave,
  parse: parseSave,
  migrations: { 1: migrateV1ToV2, 2: migrateV2ToV3 },
};
