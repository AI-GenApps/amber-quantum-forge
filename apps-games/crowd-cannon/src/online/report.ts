import type { ArcadeOnline } from "@web-games/arcade-online";

/** A battle that just ended and counts for the cloud (a campaign level or the scored daily). */
export interface FinishedRun {
  /** The UTC date of the scored daily; null for a campaign level. */
  readonly dailyDate: string | null;
  readonly won: boolean;
  /** The core's `encodeMoves` of the recorded input log. */
  readonly moves: string;
}

/**
 * What goes to the cloud when a battle ends: a won scored daily is submitted with the core's own
 * move encoding (the server replays it with the same core and ranks the recomputed score), then
 * the progress is synced. A lost run replays to a score of 0 and is not ranked, so it is not sent.
 * Never throws and never waits on the player: every failure stays inside the online client.
 */
export const reportFinished = async (online: ArcadeOnline, run: FinishedRun): Promise<void> => {
  if (!online.configured) return;
  try {
    if (run.dailyDate !== null && run.won && run.moves !== "") {
      await online.daily.submit(run.dailyDate, run.moves);
    }
    await online.afterGame();
  } catch {
    // Offline play never depends on the network.
  }
};
