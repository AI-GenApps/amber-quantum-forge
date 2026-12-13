import { type MergeResult, saveDigest } from "@web-games/arcade-online";
import { mergeSaves, type Save } from "@web-games/merge-trails-core";

/** Two daily records of the same day: the best of each number, never the older of two scores. */
const withSameDay = (merged: Save, local: Save, server: Save): Save => {
  const a = local.daily;
  const b = server.daily;
  if (a.lastDate === "" || a.lastDate !== b.lastDate) return merged;
  return {
    ...merged,
    daily: {
      ...merged.daily,
      lastScore: Math.max(a.lastScore, b.lastScore),
      streak: Math.max(a.streak, b.streak),
    },
  };
};

/**
 * Decides what a cloud sync keeps when this device and the cloud differ. Progress only ever grows:
 * the union of both saves (best stars, fewest moves and best score per level, the better endless
 * record, the later daily with the larger counters), so signing in on a second device never loses
 * anything. It never asks the player. The run in progress and today's attempt are not part of the
 * cloud save (the server only stores the progress record), so the newer game on each device stays.
 */
export const mergeTrailsSave = (local: Save, server: Save): MergeResult<Save> => {
  const localText = saveDigest(local);
  const serverText = saveDigest(server);
  if (localText === serverText) return { choice: "local" };
  const merged = withSameDay(mergeSaves(local, server), local, server);
  const mergedText = saveDigest(merged);
  if (mergedText === localText) return { choice: "local" };
  if (mergedText === serverText) return { choice: "server" };
  return { choice: "merged", save: merged };
};
