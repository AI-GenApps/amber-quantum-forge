import {
  createGame,
  type GameResultToken,
  HISTORY_LIMIT,
  type HistoryOpponent,
  type HistoryRecord,
  importPgn,
  isGameOver,
  PERSONA_IDS,
  parseDate,
  parseFen,
  readClock,
  readTimeSetting,
} from "@web-games/chess-core";
import { readNames, readStartMode } from "./config-sections";
import { asObject, readBool, readInt, readOneOf } from "./fields";
import { type GameInProgress, type GameMode, MAX_SAVED_PLIES } from "./types";

const MODES: readonly GameMode[] = ["ai", "pass"];
const RESULTS: readonly GameResultToken[] = ["1-0", "0-1", "1/2-1/2", "*"];
const OPPONENTS: readonly HistoryOpponent[] = [...PERSONA_IDS, "pass"];
const COLORS: readonly number[] = [0, 1];

const validDate = (value: unknown): value is string =>
  typeof value === "string" && parseDate(value) !== null;

const replays = (fen: string, moves: readonly string[]): boolean => {
  if (!parseFen(fen).ok) return false;
  const game = createGame(fen);
  for (const san of moves) {
    if (!game.play(san).ok) return false;
  }
  return !isGameOver(game.status());
};

export const readGame = (value: unknown): GameInProgress | null => {
  if (value === null || value === undefined) return null;
  const input = asObject(value);
  const mode = readOneOf(input.mode, MODES, "ai");
  const opponent = readOneOf(input.opponent, PERSONA_IDS, "pip");
  const color = readInt(input.playerColor, 0, 0, 1);
  const fen = input.initialFen;
  const moves = input.moves;
  if (typeof fen !== "string" || !Array.isArray(moves) || moves.length > MAX_SAVED_PLIES) {
    return null;
  }
  if (!moves.every((move): move is string => typeof move === "string")) return null;
  if (mode === "ai" && input.opponent !== opponent) return null;
  if (!validDate(input.startedOn) || !replays(fen, moves)) return null;
  const clock = readClock(input.clock);
  const pass = mode === "pass";
  // flipAfterTurn is the single source of truth. The legacy faceToFace flag only decides a save
  // that has no flipAfterTurn at all (written before v3); a stale flag never overrides it.
  const flipAfterTurn =
    typeof input.flipAfterTurn === "boolean" ? input.flipAfterTurn : input.faceToFace !== true;
  const faceToFace = pass && !flipAfterTurn;
  const timeSetting = readTimeSetting(input.timeSetting);
  return {
    mode,
    opponent: mode === "ai" ? opponent : null,
    playerColor: color as 0 | 1,
    initialFen: fen,
    moves,
    hintsUsed: readInt(input.hintsUsed, 0),
    takebacks: readInt(input.takebacks, 0),
    seed: readInt(input.seed, 1, 0, 0xffffffff),
    startedOn: input.startedOn,
    clock: clock !== null && clock.flagged === null ? clock : null,
    faceToFace,
    ...(pass
      ? {
          playerNames: readNames(input.playerNames),
          startMode: readStartMode(input.startMode),
          flipAfterTurn: !faceToFace,
        }
      : readBool(input.assisted, false)
        ? { assisted: true }
        : {}),
    ...(timeSetting === null ? {} : { timeSetting }),
  };
};

const readRecord = (value: unknown): HistoryRecord | null => {
  const input = asObject(value);
  const { id, pgn, date } = input;
  if (typeof id !== "string" || id === "" || typeof pgn !== "string" || !validDate(date)) {
    return null;
  }
  if (!importPgn(pgn).ok) return null;
  const change = input.ratingChange;
  return {
    id,
    pgn,
    date,
    result: readOneOf(input.result, RESULTS, "*"),
    opponent: readOneOf(input.opponent, OPPONENTS, "pass"),
    playerColor: readInt(input.playerColor, 0, 0, 1) as 0 | 1,
    moves: readInt(input.moves, 0),
    rated: readBool(input.rated, false),
    ratingChange:
      typeof change === "number" && Number.isInteger(change) && Math.abs(change) < 1000
        ? change
        : null,
  };
};

export const readHistory = (value: unknown): HistoryRecord[] => {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: HistoryRecord[] = [];
  for (const item of value) {
    const record = readRecord(item);
    if (!record || seen.has(record.id) || !COLORS.includes(record.playerColor)) continue;
    seen.add(record.id);
    out.push(record);
    if (out.length === HISTORY_LIMIT) break;
  }
  return out;
};
