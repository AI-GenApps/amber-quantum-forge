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
export { generateMoves, legalCaptures, legalMoves } from "./movegen";
export type { ExportOptions, PgnError, PgnErrorCode, PgnImport, PgnTags } from "./pgn";
export { exportPgn, importPgn } from "./pgn";
export type { Undo } from "./position";
export { makeMove, unmakeMove } from "./position";
export type { Rng } from "./rng";
export { fnv1a, mulberry32, nextInt } from "./rng";
export type { SanError, SanErrorCode, SanResult } from "./san";
export { parseSan, toSan } from "./san";
export { gameStatus, insufficientMaterial, isGameOver, resultToken } from "./status";
export * from "./types";
