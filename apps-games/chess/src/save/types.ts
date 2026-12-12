import type {
  ClockState,
  Color,
  DailyResults,
  GameStats,
  HistoryRecord,
  PersonaId,
  PuzzleResults,
  RatingState,
  StreakState,
} from "@web-games/chess-core";
import type { AppDesign } from "../design/types";
import type { AppThemeId } from "../theme/appThemes";

export const SAVE_KEY = "chess.save";
export const SAVE_VERSION = 2;
export const MAX_SAVED_PLIES = 1000;

export interface SaveSettings {
  sound: boolean;
  music: boolean;
  haptics: boolean;
  reducedMotion: boolean;
  highContrast: boolean;
  matchAppTheme: boolean;
  appDesign?: AppDesign;
  appTheme: AppThemeId;
  boardTheme: string;
  pieceSet: string;
  showLegalMoves: boolean;
  showCoordinates: boolean;
  flipBoard: boolean;
  confirmMoves: boolean;
  autoQueen: boolean;
}

export type GameMode = "ai" | "pass";

export interface GameInProgress {
  mode: GameMode;
  opponent: PersonaId | null;
  playerColor: Color;
  initialFen: string;
  moves: string[];
  hintsUsed: number;
  takebacks: number;
  seed: number;
  startedOn: string;
  clock: ClockState | null;
  faceToFace: boolean;
}

export interface Unlocked {
  chapters: number[];
  boards: string[];
  pieces: string[];
}

interface DailySave {
  streak: StreakState;
  results: DailyResults;
}

export interface ChessSave {
  settings: SaveSettings;
  rating: RatingState;
  stats: GameStats;
  puzzles: PuzzleResults;
  daily: DailySave;
  unlocked: Unlocked;
  game: GameInProgress | null;
  history: HistoryRecord[];
  onboardingDone: boolean;
}
