import type { SaveResult, VersionedSave } from "@web-games/arcade-contract";

/**
 * What a game decides when its local save and the cloud copy differ.
 * `local` keeps this device (and pushes it), `server` takes the cloud copy, `merged` is a new save
 * built from both, `ask` leaves the choice to the player (sync pauses, play goes on).
 */
export type MergeResult<Save> =
  | { readonly choice: "local" }
  | { readonly choice: "server" }
  | { readonly choice: "merged"; readonly save: Save }
  | { readonly choice: "ask" };

/** Both arguments passed `validateSave`. Must be pure. */
export type SaveMerge<Save> = (local: Save, server: Save) => MergeResult<Save>;

/** A stable text of a save, used to tell "the same" from "different". */
export const saveDigest = (value: unknown): string => JSON.stringify(value) ?? "";

/**
 * The default merge: keep the copy with more progress (`progressOf`, a number a game derives from
 * its save, e.g. games played plus best score). Equal numbers with different content are ambiguous
 * and the player is asked.
 */
export const defaultMerge =
  <Save extends VersionedSave>(progressOf: (save: Save) => number): SaveMerge<Save> =>
  (local, server) => {
    if (saveDigest(local) === saveDigest(server)) return { choice: "local" };
    const a = progressOf(local);
    const b = progressOf(server);
    if (a > b) return { choice: "local" };
    if (b > a) return { choice: "server" };
    return { choice: "ask" };
  };

/** What a replacing write answers: the save it wrote when that is not the copy it was given. */
// biome-ignore lint/suspicious/noConfusingVoidType: lets an `async` write that answers nothing fit.
export type Written<Save> = Save | void;

/**
 * What the sync needs from a game. The local save stays the source of truth: it is read from and
 * written to the game's own storage, the cloud only ever replaces it through `store`.
 */
export interface SyncAdapter<Save extends VersionedSave> {
  /** The core's `saveVersion`, sent with every upload. */
  readonly saveVersion: number;
  /** The local save as it is now (the core's `emptySave()` for a new player). */
  load(): Promise<Save>;
  /**
   * Replaces the local save with a merged or cloud copy. A game whose store keeps device-only parts
   * (settings) or unions the copy with what is there may resolve with the save it actually wrote;
   * that, not the cloud copy, is then what counts as agreed with the cloud. Otherwise the cloud
   * copy is assumed to have been written as it is.
   */
  store(save: Save): Promise<Written<Save>>;
  /**
   * Takes the cloud copy exactly as it is. Used when this device changed nothing since the last
   * sync, so the cloud copy is simply the newer state (a coin spent on the other device stays
   * spent). Default: `store`. A game whose `store` unions the copy with what is on the device
   * (to keep a win that landed while the sync ran) gives a plain replacing `adopt`.
   */
  adopt?(save: Save): Promise<Written<Save>>;
  /** The core's `validateSave`: judges (and migrates) untrusted cloud data. */
  validate(input: unknown): SaveResult<Save>;
  /** Default: {@link defaultMerge} over `progressOf`, or `ask` when neither is given. */
  merge?: SaveMerge<Save>;
  progressOf?: (save: Save) => number;
  /** A short line about a save ("12 games, best 2048"), shown when the player has to choose. */
  summarize?: (save: Save) => string;
}

export const mergeOf = <Save extends VersionedSave>(
  adapter: SyncAdapter<Save>,
): SaveMerge<Save> => {
  if (adapter.merge) return adapter.merge;
  if (adapter.progressOf) return defaultMerge(adapter.progressOf);
  return defaultMerge(() => 0);
};
