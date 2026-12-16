import type { VersionedSave } from "@web-games/arcade-contract";
import type { StorageAdapter } from "@web-games/kit";
import type { ArcadeApi } from "./api";
import type { Auth } from "./auth";
import type { Signal } from "./signal";
import type { SyncAdapter } from "./sync-merge";

export type SyncStatus =
  | "unavailable" // online is not configured: nothing ever happens
  | "idle" // configured, not synced yet
  | "syncing"
  | "synced"
  | "offline" // the network or the server is not reachable; the next trigger retries
  | "conflict" // the player has to choose between two saves; play goes on meanwhile
  | "error";

export interface SyncConflict {
  readonly localSummary: string | null;
  readonly serverSummary: string | null;
}

export interface SyncState {
  readonly status: SyncStatus;
  readonly lastSyncedAtMs: number | null;
  readonly errorCode: string | null;
  readonly conflict: SyncConflict | null;
}

export interface SyncService {
  readonly state: Signal<SyncState>;
  /**
   * Reconciles the local save with the cloud copy. Offline-first: it never throws, never blocks
   * play, and a call made while a run is going just asks for one more pass. Call it on start,
   * on resume and after a game.
   */
  run(): Promise<SyncState>;
  /** Settles a `conflict` status with the player's choice. */
  resolveConflict(choice: "local" | "server"): Promise<SyncState>;
  /**
   * The player chose to erase the cloud save too (a reset of this device with that box ticked):
   * the next sync uploads the local save as it is, replacing the cloud copy instead of restoring
   * from it. The choice is kept across reloads until an upload succeeds. Without this call a
   * local save that is behind the cloud is never allowed to replace it.
   */
  replaceCloud(): Promise<SyncState>;
  /** Forgets what is known about the cloud copy (after sign out or deletion); the local save stays. */
  forget(): Promise<void>;
  /**
   * Runs `reset`, the game's erase of this device's save (a "Reset progress" that leaves the cloud
   * copy alone), so that the sync never mistakes the empty save for an ordinary change of play.
   * What was last agreed with the cloud is dropped before and after the erase, and a sync that is
   * running meanwhile gives up: the next one sees a device without a base and merges with the
   * cloud copy (restoring what the cloud has) instead of uploading the empty save over it. Not for
   * "also erase my cloud save", which is {@link SyncService.replaceCloud}, called after this.
   *
   * With `replaceCloud: true` (the player also chose to erase the cloud save) the choice is
   * recorded before the erase and again after it, so a sync that runs meanwhile uploads the local
   * save instead of restoring from the cloud. Call {@link SyncService.replaceCloud} afterwards to
   * make the sync happen now.
   */
  resetLocal(
    reset: () => Promise<void> | void,
    options?: { readonly replaceCloud?: boolean },
  ): Promise<void>;
}

export interface SyncDeps<Save extends VersionedSave> {
  readonly configured: boolean;
  readonly api: Pick<ArcadeApi, "getSave" | "putSave">;
  /** `paused` is `Auth.paused`: while the cloud is off the status is "unavailable" and nothing is sent. */
  readonly auth: Pick<Auth, "token" | "uid"> & Partial<Pick<Auth, "paused">>;
  readonly storage: StorageAdapter;
  /** Storage key of the bookkeeping (`onlineKeys(gameId).syncMeta`). */
  readonly metaKey: string;
  /** Storage key of the "replace the cloud save" choice (`onlineKeys(gameId).syncForce`). */
  readonly forceKey?: string;
  readonly adapter: SyncAdapter<Save>;
  readonly now: () => number;
}
