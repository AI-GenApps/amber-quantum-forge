import {
  DAILY_SUBMIT_WINDOW_DAYS,
  type DailySubmitRequest,
  type DailySubmitResponse,
  MAX_MOVES_PER_GAME,
  utcDateOf,
} from "@web-games/arcade-contract";
import { ArcadeError } from "./errors";
import type { ArcadeGameEntry } from "./registry";
import type { ArcadeStore } from "./store";

const DAY_MS = 86_400_000;

/** The UTC dates a daily result may be submitted for: today and `DAILY_SUBMIT_WINDOW_DAYS` back. */
const submittableDates = (nowMs: number): string[] =>
  Array.from({ length: DAILY_SUBMIT_WINDOW_DAYS + 1 }, (_, back) =>
    utcDateOf(nowMs - back * DAY_MS),
  );

/**
 * Validates a daily submission by replaying it, then stores it. The seed is derived here from the
 * date, so a client cannot pick an easy board; the stored score and best come from the replay, so a
 * client cannot claim a higher number than the moves earn.
 */
export async function submitDailyResult(args: {
  store: ArcadeStore;
  entry: ArcadeGameEntry;
  uid: string;
  request: DailySubmitRequest;
  now: Date;
}): Promise<DailySubmitResponse> {
  const { store, entry, uid, request, now } = args;
  const { core } = entry;
  if (!submittableDates(now.getTime()).includes(request.date)) {
    throw new ArcadeError(
      "date_out_of_window",
      "A daily result can only be submitted for today or yesterday (UTC)",
    );
  }
  const decoded = core.decodeMoves(request.moves);
  if (!decoded.ok) throw new ArcadeError("invalid_replay", `Moves are not valid: ${decoded.error}`);
  if (decoded.moves.length === 0 || decoded.moves.length > MAX_MOVES_PER_GAME) {
    throw new ArcadeError("invalid_replay", "The number of moves is out of range");
  }

  const seed = core.dailySeed(request.date);
  const replay = core.replay(seed, decoded.moves, core.dailyOptions);
  if (!replay.valid) {
    throw new ArcadeError(
      "invalid_replay",
      `The moves do not replay on today's board (${replay.reason ?? "invalid"})`,
    );
  }
  if (entry.dailyRequiresFinish && !replay.finished) {
    throw new ArcadeError("invalid_replay", "The game must be finished to be submitted");
  }
  if (entry.dailyMinScore !== undefined && replay.score < entry.dailyMinScore) {
    throw new ArcadeError("invalid_replay", "The run must be won to be submitted");
  }

  const outcome = await store.submitDaily({
    uid,
    gameId: entry.gameId,
    date: request.date,
    seed,
    moves: request.moves,
    score: replay.score,
    best: replay.best,
    movesCount: replay.movesCount,
    createdAt: now,
  });
  const rank = await store.rankOf(uid, entry.gameId, request.date);
  const stored = outcome.result;
  return {
    accepted: outcome.status !== "kept",
    date: request.date,
    score: stored.score,
    best: stored.best,
    movesCount: stored.movesCount,
    finished: replay.finished,
    improved: outcome.status === "improved",
    rank,
  };
}
