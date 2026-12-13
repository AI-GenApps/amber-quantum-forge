import { type MergeResult, saveDigest } from "@web-games/arcade-online";
import { mergeSaves, type Save } from "@web-games/element-forge-core";

/**
 * What cloud sync does when this device and the cloud hold different profiles of the same player.
 *
 * The cloud profile is the core `Save`: best score, best tier, games played, the collection book
 * (a bit mask of discovered elements) and the catalyst count. `mergeSaves` takes the larger of
 * every counter and the union of the book, so nothing earned on either device is ever lost. A game
 * in progress is not part of the cloud save (it stays on the device that is playing it, and the
 * daily board is a replay the server validates), so there is no "newer game" to choose.
 *
 * Both arguments already passed `validateSave`. Pure.
 */
export const mergeProfiles = (local: Save, server: Save): MergeResult<Save> => {
  const merged = mergeSaves(local, server);
  const digest = saveDigest(merged);
  if (digest === saveDigest(local)) return { choice: "local" };
  if (digest === saveDigest(server)) return { choice: "server" };
  return { choice: "merged", save: merged };
};

/** A short line about a profile, shown if the player is ever asked to choose between two. */
export const summarizeProfile = (save: Save): string =>
  `${save.games} games, best score ${save.best}`;
