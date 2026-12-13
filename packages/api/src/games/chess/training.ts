/// Memory training, Daily challenge: validation and operations behind
/// `POST /training/daily` and `GET /training/daily/:date/leaderboard`. The accuracy is never
/// taken from the client: it is recomputed here with chess-core `scoreDaily`.
import { GENERATOR_VERSION, normalizeDailyDate, scoreDaily } from "@web-games/chess-core";
import {
  type ChessAccountKind,
  type ChessTrainingDailyRecord,
  type ChessTrainingLeaderboardWire,
  type ChessTrainingResultWire,
  TRAINING_LEADERBOARD_DEFAULT_LIMIT,
  TRAINING_LEADERBOARD_MAX_LIMIT,
  TRAINING_MAX_DURATION_MS,
  TRAINING_MIN_DURATION_MS,
} from "./contracts";
import { ChessError } from "./errors";
import { ensurePlayer, type OpCtx } from "./match-ops";
import type { ChessTx } from "./store";

const invalid = (message: string): ChessError =>
  new ChessError(400, "chess_invalid_request", message);

/** `YYYY-MM-DD` of an epoch-ms instant, in UTC. */
export const utcDate = (ms: number): string => new Date(ms).toISOString().slice(0, 10);

/** A real calendar date written `YYYY-MM-DD`. */
export const parseTrainingDate = (raw: unknown): string => {
  if (typeof raw !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(raw) || !normalizeDailyDate(raw)) {
    throw invalid("date must be a calendar date written YYYY-MM-DD");
  }
  return raw;
};

export interface DailySubmission {
  date: string;
  placement: string;
  /** Clamped to 1 s .. 30 min when stored. */
  durationMs: number;
  generatorVersion: number;
}

/** Longest valid placement: 64 squares of single pieces plus 7 slashes. */
const MAX_PLACEMENT_LENGTH = 71;

/** Only the placement field: chess-core would also accept (and ignore the rest of) a full FEN. */
const isPlacementField = (text: string): boolean =>
  text.length <= MAX_PLACEMENT_LENGTH && /^[1-8pnbrqkPNBRQK/]+$/.test(text);

export const parseDailySubmission = (body: Record<string, unknown>): DailySubmission => {
  const date = parseTrainingDate(body.date);
  const { placement, durationMs, generatorVersion } = body;
  if (typeof placement !== "string" || !isPlacementField(placement)) {
    throw invalid("placement must be the piece placement field of a FEN");
  }
  if (typeof durationMs !== "number" || !Number.isFinite(durationMs) || durationMs < 0) {
    throw invalid("durationMs must be a non-negative number");
  }
  if (typeof generatorVersion !== "number" || !Number.isInteger(generatorVersion)) {
    throw invalid("generatorVersion must be an integer");
  }
  return { date, placement, durationMs: Math.round(durationMs), generatorVersion };
};

export const parseLeaderboardLimit = (raw: string | undefined): number => {
  if (raw === undefined) return TRAINING_LEADERBOARD_DEFAULT_LIMIT;
  const limit = Number(raw);
  if (!Number.isInteger(limit) || limit < 1 || limit > TRAINING_LEADERBOARD_MAX_LIMIT) {
    throw invalid(`limit must be an integer between 1 and ${TRAINING_LEADERBOARD_MAX_LIMIT}`);
  }
  return limit;
};

const resultWire = (entry: ChessTrainingDailyRecord, rank: number): ChessTrainingResultWire => ({
  date: entry.date,
  accuracy: entry.accuracy,
  durationMs: entry.durationMs,
  rank,
  createdAt: entry.createdAt.toISOString(),
});

const alreadySubmitted = async (
  tx: ChessTx,
  entry: ChessTrainingDailyRecord,
): Promise<ChessError> =>
  new ChessError(
    409,
    "already_submitted",
    "Today's challenge was already scored; the first attempt counts",
    { result: resultWire(entry, await tx.trainingRankOf(entry)) },
  );

/** The dates a submission may name: yesterday, today or tomorrow by the server's UTC clock. */
const submittableDates = (nowMs: number): string[] =>
  [-1, 0, 1].map((offset) => utcDate(nowMs + offset * 86_400_000));

/** Scores and stores the caller's first attempt of `date`; later ones answer 409 with it. */
export const submitDaily = async (
  tx: ChessTx,
  ctx: OpCtx,
  uid: string,
  kind: ChessAccountKind | null,
  input: DailySubmission,
): Promise<ChessTrainingResultWire> => {
  if (!submittableDates(ctx.now.getTime()).includes(input.date)) {
    throw invalid("date must be today or an adjacent day (UTC)");
  }
  if (input.generatorVersion !== GENERATOR_VERSION) {
    throw new ChessError(
      409,
      "generator_mismatch",
      "This challenge was made by a different version; update the app and try again",
      { generatorVersion: GENERATOR_VERSION },
    );
  }
  const accuracy = isPlacementField(input.placement)
    ? scoreDaily(input.date, input.placement)
    : null;
  if (accuracy === null) throw invalid("placement is not a valid FEN piece placement");
  const existing = await tx.getTrainingDaily(uid, input.date);
  if (existing) throw await alreadySubmitted(tx, existing);
  await ensurePlayer(tx, ctx, uid, kind);
  const entry: ChessTrainingDailyRecord = {
    uid,
    date: input.date,
    generatorVersion: GENERATOR_VERSION,
    accuracy,
    durationMs: Math.min(
      TRAINING_MAX_DURATION_MS,
      Math.max(TRAINING_MIN_DURATION_MS, input.durationMs),
    ),
    placement: input.placement,
    createdAt: ctx.now,
  };
  if (!(await tx.insertTrainingDaily(entry))) {
    const winner = await tx.getTrainingDaily(uid, input.date);
    throw winner ? await alreadySubmitted(tx, winner) : invalid("could not store the attempt");
  }
  return resultWire(entry, await tx.trainingRankOf(entry));
};

export const dailyLeaderboard = async (
  tx: ChessTx,
  uid: string | null,
  date: string,
  limit: number,
): Promise<ChessTrainingLeaderboardWire> => {
  const rows = await tx.listTrainingLeaderboard(date, limit);
  const own = uid ? await tx.getTrainingDaily(uid, date) : null;
  return {
    date,
    generatorVersion: GENERATOR_VERSION,
    entries: rows.map((row, index) => ({
      rank: index + 1,
      nickname: row.nickname,
      accuracy: row.accuracy,
      durationMs: row.durationMs,
      you: row.uid === uid,
    })),
    you: own ? resultWire(own, await tx.trainingRankOf(own)) : null,
  };
};
