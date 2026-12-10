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
