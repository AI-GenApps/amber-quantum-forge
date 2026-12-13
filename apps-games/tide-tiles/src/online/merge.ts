import { type MergeResult, saveDigest } from "@web-games/arcade-online";
import {
  decodeMoves,
  MAX_DAILY_ENTRIES,
  type Save,
  type SavedRun,
} from "@web-games/tide-tiles-core";

const movesIn = (run: SavedRun): number => {
  const decoded = decodeMoves(run.moves);
  return decoded.ok ? decoded.moves.length : 0;
};

/**
 * The saved run that carries on. A run belongs to the game after the finished ones, so the save with
 * more played games is the later one (and a run of the earlier save is already over there). With
 * the same number of played games the run with more swipes wins, a tie keeps this device's run.
 */
export const newerRun = (local: Save, server: Save): SavedRun | null => {
  if (local.gamesPlayed !== server.gamesPlayed) {
    return local.gamesPlayed > server.gamesPlayed ? local.run : server.run;
  }
  if (local.run === null) return server.run;
  if (server.run === null) return local.run;
  return movesIn(server.run) > movesIn(local.run) ? server.run : local.run;
};

/** Every banked day of both saves; a day on both keeps the higher score; newest days first. */
const unionDaily = (a: Save["daily"], b: Save["daily"]): Record<string, number> => {
  const days: Record<string, number> = { ...a };
  for (const [date, score] of Object.entries(b)) days[date] = Math.max(days[date] ?? 0, score);
  return Object.fromEntries(
    Object.entries(days)
      .sort(([x], [y]) => (x < y ? 1 : -1))
      .slice(0, MAX_DAILY_ENTRIES),
  );
};

/** The merge of two saves, always a valid `Save` in the core's canonical key order. */
export const combine = (local: Save, server: Save): Save => ({
  version: local.version,
  bestScore: Math.max(local.bestScore, server.bestScore),
  bestTier: Math.max(local.bestTier, server.bestTier),
  gamesPlayed: Math.max(local.gamesPlayed, server.gamesPlayed),
  totalSwipes: Math.max(local.totalSwipes, server.totalSwipes),
  daily: unionDaily(local.daily, server.daily),
  run: newerRun(local, server),
});

/**
 * Cloud sync merge: best score, best tier and the counters keep the higher value, banked daily days
 * are united, and the newer saved run carries on. Never asks the player: the result is `local` or
 * `server` when one side already holds everything, else `merged`.
 */
export const mergeSaves = (local: Save, server: Save): MergeResult<Save> => {
  const merged = combine(local, server);
  const digest = saveDigest(merged);
  if (digest === saveDigest(local)) return { choice: "local" };
  if (digest === saveDigest(server)) return { choice: "server" };
  return { choice: "merged", save: merged };
};

export const progressOf = (save: Save): number =>
  save.gamesPlayed * 1_000_000 + save.bestScore + Object.keys(save.daily).length;

export const summarize = (save: Save): string =>
  `${save.gamesPlayed} games, best ${save.bestScore.toLocaleString("en-US")}`;
