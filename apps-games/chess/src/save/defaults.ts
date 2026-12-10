import {
  DEFAULT_BOARD_THEME,
  DEFAULT_PIECE_SET,
  emptyGameStats,
  emptyStreak,
  initialRating,
} from "@web-games/chess-core";
import type { ChessSave, SaveSettings } from "./types";

export const defaultSettings = (): SaveSettings => ({
  sound: true,
  music: true,
  haptics: true,
  reducedMotion: false,
  highContrast: false,
  boardTheme: DEFAULT_BOARD_THEME,
  pieceSet: DEFAULT_PIECE_SET,
  showLegalMoves: true,
  showCoordinates: true,
  flipBoard: false,
  confirmMoves: false,
  autoQueen: false,
});

export const defaultSave = (): ChessSave => ({
  settings: defaultSettings(),
  rating: initialRating(),
  stats: emptyGameStats(),
  puzzles: {},
  daily: { streak: emptyStreak(), results: {} },
  unlocked: { chapters: [1], boards: [DEFAULT_BOARD_THEME], pieces: [DEFAULT_PIECE_SET] },
  game: null,
  history: [],
  onboardingDone: false,
});
