export const version = "0.1.0";
export const GAME_ID = "chess";

export type { Book, BookLineError, BookResult } from "./ai/book";
export { BOOK_FIXTURE_LINES, buildBook, lookupBook, selectBookMove } from "./ai/book";
export { evaluate } from "./ai/eval";
export type { Hint } from "./ai/hint";
export { hintMove } from "./ai/hint";
export type { Persona, PersonaId } from "./ai/personas";
export { BOOK_FULL, chooseMove, getPersona, PERSONAS } from "./ai/personas";
export type { RootScore, SearchConfig, SearchResult } from "./ai/search";
export { search } from "./ai/search";
export { isCheck, isSquareAttacked } from "./attacks";
export type { CastleSquares } from "./castling";
export { castleIndex, castleSquares, isKingSideCastle, STANDARD_ROOKS } from "./castling";
export {
  CHESS960_COUNT,
  CHESS960_STANDARD_INDEX,
  chess960Fen,
  chess960IndexOf,
  chess960Layout,
  randomChess960Index,
  seededChess960Index,
} from "./chess960";
export type { ClockState, SplitTimeControl, TimeControl, TimeSetting } from "./clock";
export {
  CUSTOM_INCREMENT,
  CUSTOM_MINUTES,
  canDeliverMate,
  clockSetting,
  controlFor,
  createClock,
  customSplitTimeControl,
  customTimeControl,
  flaggedColor,
  flagResult,
  formatClock,
  isPresetControl,
  isRunning,
  isSplitControl,
  LOW_TIME_MS,
  MINUTE_MS,
  pauseClock,
  pgnTimeControl,
  pgnTimeTags,
  pressClock,
  readClock,
  readTimeControl,
  readTimeSetting,
  remainingMs,
  resumeClock,
  SECOND_MS,
  sameTimeControl,
  sameTimeSetting,
  settingFor,
  splitTimeControl,
  spokenClock,
  startClock,
  switchClock,
  TIME_PRESETS,
  timeControl,
  timeControlKey,
  withPgnTags,
  withTimeControlTag,
} from "./clock";
export type { BookLine } from "./content/books";
export {
  BOOK_LINES,
  bookLinesFor,
  FULL_BOOK_PLIES,
  PERSONA_BOOKS,
  personaBook,
  personaBookPlies,
} from "./content/books";
export {
  CHAPTERS,
  getChapter,
  PUZZLES_PER_CHAPTER,
  STARS_PER_PUZZLE,
  TOTAL_PUZZLES,
} from "./content/chapters";
export type { CheckResult, CheckStatus, PuzzleProgress, ReplyResult } from "./content/check";
export { advanceProgress, checkPuzzleMove, puzzleReply, START_PROGRESS } from "./content/check";
export { coordinate, moveFromCoordinate } from "./content/coords";
export type { Proof } from "./content/prove";
export { NODE_CAP, proveObjective } from "./content/prove";
export { chapterPuzzles, getPuzzle, PUZZLES } from "./content/puzzles";
export { swapColours, transformCoordinate, transformFen, variantPuzzle } from "./content/symmetry";
export type {
  Chapter,
  ChapterId,
  Objective,
  ObjectiveType,
  Puzzle,
  PuzzleVariant,
  Symmetry,
} from "./content/types";
export { objectiveLabel, SYMMETRIES } from "./content/types";
export type { Verification } from "./content/verify";
export { verifyPuzzle } from "./content/verify";
export type { LocalDate } from "./daily";
export {
  ARCHIVE_DAYS,
  addDays,
  archiveDates,
  chapterVariant,
  DAILY_EPOCH,
  DAILY_GENERATOR,
  dailyPuzzle,
  dailyTheme,
  dateFromDayNumber,
  dayNumber,
  formatDate,
  occurrenceIndex,
  parseDate,
  VARIANTS_PER_CHAPTER,
  variantIndexFor,
  WEEKDAY_CHAPTERS,
  weekdayChapter,
  weekdayIndex,
} from "./daily";
export type { Cosmetic, Medallion } from "./economy";
export {
  BOARD_THEMES,
  CHAPTER_UNLOCK_STARS,
  DEFAULT_BOARD_THEME,
  DEFAULT_PIECE_SET,
  FREEZE_CAP,
  HISTORY_LIMIT,
  K_EARLY,
  K_EARLY_GAMES,
  K_LATER,
  MAX_STARS,
  MEDALLIONS,
  OPPONENT_RATINGS,
  PIECE_SETS,
  RATING_FLOOR,
  START_RATING,
} from "./economy";
export type { FenError, FenErrorCode, FenResult } from "./fen";
export { createPosition, parseFen, START_FEN, toFen } from "./fen";
export type {
  Game,
  GameResultToken,
  HistoryEntry,
  PlayError,
  PlayErrorCode,
  PlayResult,
} from "./game";
export { createGame, repetitionKey } from "./game";
export type { HandicapPreset, HandicapSide } from "./handicap";
export {
  buildHandicapFen,
  HANDICAP_PRESETS,
  handicapPresetFen,
  handicapPresetSquares,
  isHandicapRemovable,
} from "./handicap";
export { generateMoves, legalCaptures, legalMoves } from "./movegen";
export type { ExportOptions, PgnError, PgnErrorCode, PgnImport, PgnTags } from "./pgn";
export { CHESS960_VARIANT, exportPgn, importPgn } from "./pgn";
export type { Undo } from "./position";
export { makeMove, unmakeMove } from "./position";
export type {
  DailyKind,
  DailyOutcome,
  DailyProgress,
  DailyResult,
  DailyResults,
  DailySolve,
} from "./progress/daily";
export {
  archiveSolved,
  classifyDate,
  dailiesSolved,
  solveDaily,
} from "./progress/daily";
export type { HistoryMeta, HistoryOpponent, HistoryRecord } from "./progress/history";
export { addFinishedGame, buildHistoryRecord, historySans, pgnDate } from "./progress/history";
export type { GameOptions, RatingState, RatingUpdate, Score } from "./progress/rating";
export {
  applyRated,
  applyResult,
  expectedScore,
  initialRating,
  isRated,
  kFactor,
  roundHalfAway,
} from "./progress/rating";
export type { DailyShareInput } from "./progress/share";
export { dailyShareText, formatDuration, objectiveGoal, pgnShareText } from "./progress/share";
export type {
  NextUnlock,
  StarCount,
  StarResult,
  StarResults,
  Unlock,
  UnlockedThemes,
  UnlockKind,
} from "./progress/stars";
export {
  ALL_UNLOCKS,
  bestStars,
  chapterSolved,
  chapterStars,
  chapterUnlocked,
  nextUnlock,
  puzzleStars,
  SHOW_SOLUTION_HINTS,
  starsFor,
  totalStars,
  unlockedChapters,
  unlockedThemes,
  unlocksReached,
} from "./progress/stars";
export type {
  DifficultyRecord,
  FinishedGameInfo,
  GameStats,
  OpponentRecords,
  Outcome,
  PuzzleAttempt,
  PuzzleResult,
  PuzzleResults,
} from "./progress/stats";
export {
  emptyGameStats,
  emptyPuzzleResult,
  fullMoves,
  gamesTotal,
  gamesVsAi,
  outcomeFor,
  PERSONA_IDS,
  playerMoves,
  recordCount,
  recordGame,
  recordPuzzle,
} from "./progress/stats";
export type { StreakEvent, StreakEventKind, StreakState, StreakUpdate } from "./progress/streak";
export {
  displayStreak,
  emptyStreak,
  freezeAvailable,
  medallionsFor,
  nextMedallion,
  recordArchive,
  recordDaily,
  refreshFreeze,
  weekStart,
} from "./progress/streak";
export type { Rng } from "./rng";
export { fnv1a, mulberry32, nextInt } from "./rng";
export type { SanError, SanErrorCode, SanResult } from "./san";
export { parseSan, toSan } from "./san";
export { gameStatus, insufficientMaterial, isGameOver, resultToken } from "./status";
export * from "./training/index";
export * from "./types";
