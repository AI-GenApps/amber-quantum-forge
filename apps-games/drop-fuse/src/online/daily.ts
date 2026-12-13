import type { ArcadeOnline, DailyOutcome } from "@web-games/arcade-online";
import { encodeMoves, replay } from "@web-games/drop-fuse-core";
import type { RunSummary } from "../state/actions";
import type { RunService } from "../state/runs";

/**
 * The move list of a finished daily board as the server expects it (the core's own encoding), or
 * null when there is nothing to send: a classic game, a board that was given up before it ended
 * (the server only ranks finished boards), or no drop at all.
 */
export const dailySubmission = (
  summary: RunSummary,
): { readonly date: string; readonly moves: string } | null => {
  if (summary.mode !== "daily" || summary.date === null || summary.moves.length === 0) return null;
  if (!replay(summary.seed, summary.moves).finished) return null;
  return { date: summary.date, moves: encodeMoves(summary.moves) };
};

/** Sends a finished daily to the leaderboard (queued when offline), then syncs the save. Never throws. */
export const submitFinished = async (
  online: ArcadeOnline,
  summary: RunSummary,
): Promise<DailyOutcome | null> => {
  if (!online.configured) return null;
  try {
    const submission = dailySubmission(summary);
    const outcome = submission
      ? await online.daily.submit(submission.date, submission.moves)
      : null;
    await online.afterGame();
    return outcome;
  } catch {
    // Network trouble must never reach the player; the queue and the next sync retry.
    return null;
  }
};

/** Submits every game that ends. Returns the unsubscribe function. */
export const watchFinishedRuns = (runs: RunService, online: ArcadeOnline): (() => void) =>
  runs.subscribe((summary) => void submitFinished(online, summary));
