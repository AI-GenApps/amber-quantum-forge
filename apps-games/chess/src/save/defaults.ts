import { emptyGameStats, emptyStreak, initialRating } from "@web-games/chess-core";
import {
  DEFAULT_BOARD_THEME,
  DEFAULT_PIECE_SET,
  FREE_BOARD_THEMES,
  FREE_PIECE_SETS,
} from "../board/cosmetics";
import { DEFAULT_APP_THEME } from "../theme/appThemes";
import { defaultTraining } from "./training-types";
import type { ChessSave, SaveSettings } from "./types";

export const defaultSettings = (): SaveSettings => ({
  sound: true,
  music: true,
  haptics: true,
  reducedMotion: false,
  highContrast: false,
  matchAppTheme: false,
  appTheme: DEFAULT_APP_THEME,
  boardTheme: DEFAULT_BOARD_THEME,
  pieceSet: DEFAULT_PIECE_SET,
  showLegalMoves: true,
  showCoordinates: true,
  flipBoard: true,
  confirmMoves: false,
  autoQueen: false,
  showEvalBar: false,
});

export const defaultSave = (): ChessSave => ({
  settings: defaultSettings(),
  rating: initialRating(),
  stats: emptyGameStats(),
  puzzles: {},
  daily: { streak: emptyStreak(), results: {} },
  unlocked: { chapters: [1], boards: [...FREE_BOARD_THEMES], pieces: [...FREE_PIECE_SETS] },
  game: null,
  history: [],
  onboardingDone: false,
  crowns: {},
  lastGameConfig: null,
  training: defaultTraining(),
});
