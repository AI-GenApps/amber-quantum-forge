import type { MergeResult } from "@web-games/arcade-online";
import { mergeSaves, type Resume, type Save } from "@web-games/hex-hive-core";

const digest = (save: Save): string => JSON.stringify(save);

/**
 * The game in progress after a merge. A finished game clears `resume` and raises `gamesPlayed`, so
 * the copy with more games played is the later timeline and decides (even when its resume is
 * null: the other device's game is then a stale one). With equal counts the longer game wins, and a
 * lone game is kept. A daily board that already has a result is never offered again.
 */
const pickResume = (local: Save, server: Save, daily: Save["daily"]): Resume | null => {
  let resume: Resume | null;
  if (local.gamesPlayed !== server.gamesPlayed) {
    resume = (local.gamesPlayed > server.gamesPlayed ? local : server).resume;
  } else if (local.resume !== null && server.resume !== null) {
    resume = local.resume.moves.length >= server.resume.moves.length ? local.resume : server.resume;
  } else {
    resume = local.resume ?? server.resume;
  }
  if (resume?.mode === "daily" && daily?.date === resume.date) return null;
  return resume;
};

/**
 * The merge for Hex Hive's cloud sync (pure; both saves already passed `validateSave`): every
 * record keeps its best (best score, highest tile, games played, latest daily result and streak)
 * and the later game in progress survives. Decides `local` or `server` when one side already holds
 * everything, so nothing is uploaded or stored for no reason.
 */
export const mergeHexSaves = (local: Save, server: Save): MergeResult<Save> => {
  const base = mergeSaves(local, server);
  const merged: Save = { ...base, resume: pickResume(local, server, base.daily) };
  const text = digest(merged);
  if (text === digest(local)) return { choice: "local" };
  if (text === digest(server)) return { choice: "server" };
  return { choice: "merged", save: merged };
};

/** A short line about a save for the "which one to keep" choice (never needed by the merge above). */
export const summarizeSave = (save: Save): string =>
  `${save.gamesPlayed} games, best ${save.bestScore}`;
