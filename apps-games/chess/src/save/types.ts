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
  TimeSetting,
} from "@web-games/chess-core";
import type { AppDesign } from "../design/types";
import type { AppThemeId } from "../theme/appThemes";
import type { LastGameConfig, PlayerNames, StartMode } from "./config-types";
import type { CrownsByBot } from "./training-sections";
import type { TrainingSave } from "./training-types";

export * from "./config-types";
export * from "./training-types";

export const SAVE_KEY = "chess.save";
export const SAVE_VERSION = 3;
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
  /** Show the evaluation bar (vs the computer and Pass and Play, never online). */
  showEvalBar: boolean;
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
  /** Derived from flipAfterTurn (never read on its own): a Pass and Play game with the board fixed. */
  faceToFace: boolean;
  /** Pass and Play: White first. */
  playerNames?: PlayerNames | undefined;
  /** vs the computer: the evaluation bar was on at some point (casual, no crown). */
  assisted?: boolean | undefined;
  startMode?: StartMode | undefined;
  /** The clock setting the game was started with (one or per side); null for none. */
  timeSetting?: TimeSetting | undefined;
  /** Pass and Play, the source of truth for seating: true turns the board, false is face to face. */
  flipAfterTurn?: boolean | undefined;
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
  /** Best crowns earned per bot. */
  crowns: CrownsByBot;
  lastGameConfig: LastGameConfig | null;
  training: TrainingSave;
}
