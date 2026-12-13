import type { ArcadeOnline } from "@web-games/arcade-online";
import { core, decodeMoves } from "@web-games/hex-hive-core";
import type { FinishedRecord, Profile } from "../save/profile";

/** True when the moves replay to a game that is over (the server refuses anything else). */
const isFinished = (record: FinishedRecord): boolean => {
  const decoded = decodeMoves(record.moves);
  return decoded.ok && core.replay(record.seed, decoded.moves, core.dailyOptions).finished;
};

/**
 * After every finished game: the daily result goes to the server as the core's move encoding (the
 * server replays it), then the save syncs and queued results are retried. Everything is fire and
 * forget: a failure never reaches the player and play never waits for it.
 */
export const wireOnline = (online: ArcadeOnline, profile: Profile): (() => void) =>
  profile.onFinish((record) => {
    if (!online.configured) return;
    void (async () => {
      if (record.mode === "daily" && record.date !== null && isFinished(record)) {
        await online.daily.submit(record.date, record.moves);
      }
      await online.afterGame();
    })().catch(() => undefined);
  });
