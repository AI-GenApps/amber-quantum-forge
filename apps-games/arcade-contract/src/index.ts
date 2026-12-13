export const version = "0.1.0";

export type {
  ArcadeErrorBody,
  ArcadeErrorCode,
  ArcadeProfile,
  ArcadeSaveRecord,
  DailySubmitRequest,
  DailySubmitResponse,
  DeleteAccountResponse,
  GetSaveResponse,
  LeaderboardEntry,
  LeaderboardResponse,
  PutSaveRequest,
  PutSaveResponse,
  SocialProvider,
} from "./api";
export {
  ARCADE_API_BASE,
  ARCADE_ERROR_CODES,
  arcadeApiPaths,
  DAILY_SUBMIT_WINDOW_DAYS,
  LEADERBOARD_PAGE_SIZE,
  MAX_DISPLAY_NAME_LENGTH,
  MAX_SAVE_PAYLOAD_BYTES,
} from "./api";
export type { Parsed } from "./api-validate";
export { parseDailySubmit, parsePutSave } from "./api-validate";
export { decodeInts, encodeInts, MAX_ENCODED_LENGTH } from "./codec";
export type { ConformanceOptions } from "./conformance";
export { checkCoreContract } from "./conformance";
export type {
  DecodeResult,
  GameCore,
  GameEvent,
  GameOptions,
  ReplayableCore,
  ReplayFailure,
  ReplayResult,
  SaveResult,
  StepResult,
  VersionedSave,
} from "./core";
export { IllegalMoveError } from "./core";
export type { ArcadeGameId } from "./games";
export { ARCADE_GAMES, isArcadeGameId } from "./games";
export { MAX_MOVES_PER_GAME, replayWith } from "./replay";
export type { RngDraw, RngState } from "./rng";
export { rngFrom, rngInt, rngNext, rngPick } from "./rng";
export type { Seed } from "./seed";
export { dailySeedFor, fnv1a, isUtcDate, toSeed, utcDateOf } from "./seed";
