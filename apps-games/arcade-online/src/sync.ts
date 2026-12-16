import type { ArcadeSaveRecord, VersionedSave } from "@web-games/arcade-contract";
import type { StorageAdapter } from "@web-games/kit";
import type { ArcadeApi } from "./api";
import type { Auth } from "./auth";
import { ApiError } from "./http";
import { createSignal, type Signal } from "./signal";
import { type MergeResult, mergeOf, type SyncAdapter, saveDigest } from "./sync-merge";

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

/** What was last agreed with the cloud: whose, which revision, and the digest of the local save then. */
interface SyncMeta {
  readonly uid: string;
  readonly revision: number;
  readonly digest: string;
}

/** A 409 loop that never settles (two devices writing at once) gives up after this many passes. */
const MAX_PASSES = 3;

const readMeta = (raw: string | null): SyncMeta | null => {
  if (raw === null) return null;
  try {
    const { uid, revision, digest } = JSON.parse(raw) as Partial<SyncMeta>;
    return typeof uid === "string" && typeof revision === "number" && typeof digest === "string"
      ? { uid, revision, digest }
      : null;
  } catch {
    return null;
  }
};

/** The server answers a 409 for a deleted cloud save with revision 0 and an empty payload: no copy. */
const noCloudCopy = (record: ArcadeSaveRecord | null): ArcadeSaveRecord | null =>
  record !== null && record.revision === 0 ? null : record;

class Stop extends Error {
  constructor(
    readonly status: SyncStatus,
    readonly errorCode: string | null = null,
  ) {
    super(status);
  }
}

export const createSync = <Save extends VersionedSave>(deps: SyncDeps<Save>): SyncService => {
  const { adapter } = deps;
  const merge = mergeOf(adapter);
  const state = createSignal<SyncState>({
    status: deps.configured ? "idle" : "unavailable",
    lastSyncedAtMs: null,
    errorCode: null,
    conflict: null,
  });
  let flight: Promise<SyncState> | null = null;
  let rerun = false;
  let override: "local" | "server" | null = null;
  /** Without a storage key the choice lives in memory only. */
  let forceMemory: string | null = null;

  const patch = (change: Partial<SyncState>): void => state.set({ ...state.get(), ...change });

  const rememberMeta = async (uid: string, revision: number, digest: string): Promise<void> => {
    await deps.storage.set(deps.metaKey, JSON.stringify({ uid, revision, digest })).catch(() => {});
  };

  /** The uid the "replace the cloud save" choice was made for, or null. It is never used for another account. */
  const readForce = async (): Promise<string | null> =>
    deps.forceKey === undefined
      ? forceMemory
      : ((await deps.storage.get(deps.forceKey).catch(() => null)) ?? null);
  const writeForce = async (uid: string | null): Promise<void> => {
    forceMemory = uid;
    if (deps.forceKey === undefined) return;
    await (uid === null
      ? deps.storage.remove(deps.forceKey)
      : deps.storage.set(deps.forceKey, uid)
    ).catch(() => undefined);
  };

  const synced = (): void =>
    patch({ status: "synced", lastSyncedAtMs: deps.now(), errorCode: null, conflict: null });

  /** Uploads `save` on top of `base`. A 409 returns the cloud copy that won. */
  const push = async (
    uid: string,
    save: Save,
    base: number,
  ): Promise<{ ok: true } | { ok: false; server: ArcadeSaveRecord }> => {
    const answer = await deps.api.putSave({
      baseRevision: base,
      version: adapter.saveVersion,
      payload: save,
    });
    if (answer.status === "conflict") return { ok: false, server: answer.save };
    await rememberMeta(uid, answer.save.revision, saveDigest(save));
    return { ok: true };
  };

  /** A choice for two differing saves: the player's override once, else the game's merge. */
  const decide = (local: Save, server: Save): MergeResult<Save> => {
    if (override !== null) {
      const choice = override;
      override = null;
      return { choice };
    }
    return merge(local, server);
  };

  const pass = async (): Promise<void> => {
    await deps.auth.token();
    const uid = deps.auth.uid();
    if (uid === null) throw new ApiError(0, "no_session", "Not signed in");
    let meta = readMeta(await deps.storage.get(deps.metaKey).catch(() => null));
    if (meta !== null && meta.uid !== uid) meta = null;
    let local = await adapter.load();
    let server = noCloudCopy(await deps.api.getSave());
    // The player asked for the cloud save to be erased too: the local save goes up as it is.
    const pending = await readForce();
    // A choice made for another account must never touch this one: drop it.
    if (pending !== null && pending !== uid) await writeForce(null);
    const forced = pending === uid;

    for (let attempt = 0; attempt < MAX_PASSES; attempt += 1) {
      if (forced) {
        const sent = await push(uid, local, server === null ? 0 : server.revision);
        if (sent.ok) {
          await writeForce(null);
          return;
        }
        server = noCloudCopy(sent.server);
        continue;
      }
      if (server === null) {
        const sent = await push(uid, local, 0);
        if (sent.ok) return;
        server = noCloudCopy(sent.server);
        continue;
      }
      const checked = adapter.validate(server.payload);
      if (!checked.ok) throw new Stop("error", "server_save_invalid");
      const theirs = checked.value;
      const digest = saveDigest(local);
      if (meta !== null && meta.revision === server.revision) {
        // The cloud has not moved since we last agreed: only our own changes need to go up.
        if (meta.digest === digest) return;
        // The local save changed. Almost always that is the player's own play and it goes up as it
        // is: a game's merge takes the best of each counter and would undo deliberate decreases
        // (coins spent, a game restarted, an undo). The one change that must not go up is a local
        // save that is BEHIND the cloud copy (a reset or a fresh install), which would erase the
        // player's progress. Progress only ever grows, so only then does the merge judge it.
        if (
          adapter.progressOf !== undefined &&
          adapter.progressOf(local) < adapter.progressOf(theirs)
        ) {
          const verdict = merge(local, theirs);
          if (verdict.choice === "server") {
            await adapter.store(theirs);
            await rememberMeta(uid, server.revision, saveDigest(await adapter.load()));
            return;
          }
          if (verdict.choice === "merged") {
            await adapter.store(verdict.save);
            local = verdict.save;
          }
        }
        const sent = await push(uid, local, server.revision);
        if (sent.ok) return;
        server = noCloudCopy(sent.server);
        continue;
      }
      const decision = decide(local, theirs);
      if (decision.choice === "ask") {
        patch({
          status: "conflict",
          errorCode: null,
          conflict: {
            localSummary: adapter.summarize?.(local) ?? null,
            serverSummary: adapter.summarize?.(theirs) ?? null,
          },
        });
        throw new Stop("conflict");
      }
      if (decision.choice === "server") {
        await adapter.store(theirs);
        await rememberMeta(uid, server.revision, saveDigest(await adapter.load()));
        return;
      }
      if (decision.choice === "merged") {
        await adapter.store(decision.save);
        local = decision.save;
      } else if (digest === saveDigest(theirs)) {
        // Same content under another revision: just adopt the revision.
        await rememberMeta(uid, server.revision, digest);
        return;
      }
      const sent = await push(uid, local, server.revision);
      if (sent.ok) return;
      server = noCloudCopy(sent.server);
      meta = null;
    }
    throw new Stop("error", "conflict_retry_exhausted");
  };

  /** One reconcile, with every failure turned into a status. */
  const attempt = async (): Promise<void> => {
    if (await isOff()) return;
    patch({ status: "syncing", errorCode: null, conflict: null });
    try {
      await pass();
      synced();
    } catch (error) {
      if (error instanceof Stop) {
        if (error.status !== "conflict")
          patch({ status: error.status, errorCode: error.errorCode });
      } else if (error instanceof ApiError) {
        patch({ status: error.isTransient ? "offline" : "error", errorCode: error.code });
      } else {
        patch({ status: "error", errorCode: "sync_failed" });
      }
    } finally {
      override = null;
    }
  };

  /** The cloud is off (after sign out or deletion): there is nothing to sync until the player starts again. */
  const isOff = async (): Promise<boolean> => {
    if (deps.auth.paused === undefined || !(await deps.auth.paused().catch(() => false))) {
      return false;
    }
    patch({ status: "unavailable", lastSyncedAtMs: null, errorCode: null, conflict: null });
    return true;
  };

  const start = (): Promise<SyncState> => {
    if (flight !== null) {
      rerun = true;
      return flight;
    }
    flight = (async () => {
      do {
        rerun = false;
        await attempt();
      } while (rerun && state.get().status !== "conflict");
      return state.get();
    })().finally(() => {
      flight = null;
    });
    return flight;
  };

  return {
    state,
    async run() {
      if (!deps.configured) return state.get();
      // A choice is pending: do not ask again until the player has answered.
      if (state.get().status === "conflict") return state.get();
      return start();
    },
    async resolveConflict(choice) {
      if (!deps.configured || state.get().status !== "conflict") return state.get();
      override = choice;
      return start();
    },
    async replaceCloud() {
      if (!deps.configured || (await isOff())) return state.get();
      // Tied to the account it was made for: without a known account there is nothing to replace.
      await deps.auth.token().catch(() => undefined);
      const uid = deps.auth.uid();
      if (uid === null) return state.get();
      await writeForce(uid);
      return start();
    },
    async forget() {
      override = null;
      await Promise.all([
        deps.storage.remove(deps.metaKey).catch(() => undefined),
        writeForce(null),
      ]);
      // After sign out or deletion the cloud is off ("unavailable"); otherwise it just starts over.
      if (deps.configured && !(await isOff())) {
        patch({ status: "idle", lastSyncedAtMs: null, errorCode: null, conflict: null });
      }
    },
  };
};
