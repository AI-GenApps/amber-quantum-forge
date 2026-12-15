import { type MergeResult, saveDigest } from "@web-games/arcade-online";
import { mergeSaves, type Save } from "@web-games/crowd-cannon-core";

/**
 * The union of two saves with this device's own preferences: the core merge takes the better of
 * every number, the sound, music, haptics and motion switches stay as this device has them, and
 * two records of the same daily date keep the longer streak.
 */
export const unionSave = (local: Save, server: Save): Save => {
  const merged = mergeSaves(local, server);
  const sameDay = local.lastDailyDate !== "" && local.lastDailyDate === server.lastDailyDate;
  return {
    ...merged,
    settings: local.settings,
    dailyStreak: sameDay ? Math.max(local.dailyStreak, server.dailyStreak) : merged.dailyStreak,
  };
};

/**
 * Decides what a cloud sync keeps when this device and the cloud differ. Progress only ever grows:
 * the union of both saves, so signing in on a second device never loses a star, a coin or a
 * building. It never asks the player. Today's scored attempt is not part of the cloud save (the
 * server stores the progress record only), so it stays on the device that played it.
 */
export const crowdCannonMerge = (local: Save, server: Save): MergeResult<Save> => {
  const localText = saveDigest(local);
  if (localText === saveDigest(server)) return { choice: "local" };
  const merged = unionSave(local, server);
  const mergedText = saveDigest(merged);
  if (mergedText === localText) return { choice: "local" };
  if (mergedText === saveDigest({ ...server, settings: local.settings })) {
    return { choice: "server" };
  }
  return { choice: "merged", save: merged };
};
