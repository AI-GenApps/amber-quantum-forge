import type { ArcadeSaveRecord, VersionedSave } from "@web-games/arcade-contract";
import { ApiError } from "./http";
import { createSignal } from "./signal";
import { type MergeResult, mergeOf, saveDigest } from "./sync-merge";
import type { SyncDeps, SyncService, SyncState, SyncStatus } from "./sync-types";

export type { SyncConflict, SyncDeps, SyncService, SyncState, SyncStatus } from "./sync-types";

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

/** A pass that outlived what it was started for (sign out, deletion, a local reset): it just ends. */
class Cancelled extends Error {}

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
  /**
   * Bumped whenever what a running pass knows goes stale (sign out, deletion, a local reset). A
   * pass that finds it changed stores, uploads and remembers nothing more.
   */
  let epoch = 0;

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
    const born = epoch;
    /** Throws when the account was left or the device reset since this pass began. */
    const alive = async (): Promise<void> => {
      if (epoch !== born) throw new Cancelled();
      if (deps.auth.paused !== undefined && (await deps.auth.paused().catch(() => false))) {
        throw new Cancelled();
      }
      if (epoch !== born) throw new Cancelled();
    };
    /**
     * Replaces the local save with the cloud copy, as it is (`exact`) or as the game's store judges,
     * and answers what was agreed with the cloud: the save the game says it wrote (it may keep
     * device-only parts), else the cloud copy itself. Never a fresh read of the device: play that
     * lands while the write is under way is not part of the agreement, so the next pass uploads it.
     */
    const takeCloud = async (save: Save, exact: boolean): Promise<Save> => {
      await alive();
      const written = await (exact && adapter.adopt !== undefined
        ? adapter.adopt(save)
        : adapter.store(save));
      return written ?? save;
    };
    const remember = async (uid: string, revision: number, digest: string): Promise<void> => {
      await alive();
      await rememberMeta(uid, revision, digest);
    };
    /** Uploads `save` on top of `base`. A 409 returns the cloud copy that won. */
    const push = async (
      uid: string,
      save: Save,
      base: number,
    ): Promise<{ ok: true } | { ok: false; server: ArcadeSaveRecord }> => {
      await alive();
      const answer = await deps.api.putSave({
        baseRevision: base,
        version: adapter.saveVersion,
        payload: save,
      });
      if (answer.status === "conflict") return { ok: false, server: answer.save };
      await remember(uid, answer.save.revision, saveDigest(save));
      return { ok: true };
    };
    /** Two saves the game cannot order: sync waits for the player's choice, play goes on. */
    const askPlayer = (local: Save, theirs: Save): never => {
      patch({
        status: "conflict",
        errorCode: null,
        conflict: {
          localSummary: adapter.summarize?.(local) ?? null,
          serverSummary: adapter.summarize?.(theirs) ?? null,
        },
      });
      throw new Stop("conflict");
    };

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
      let digest = saveDigest(local);
      if (meta !== null && meta.revision === server.revision) {
        // The cloud has not moved since we last agreed: only our own changes need to go up.
        if (meta.digest === digest) return;
        // The local save changed. Almost always that is the player's own play and it goes up as it
        // is: a game's merge takes the best of each counter and would undo deliberate decreases
        // (coins spent, a game restarted, an undo). The one change that must not go up is a local
        // save that is BEHIND the cloud copy (a fresh install), which would erase the player's
        // progress. Progress only ever grows, so only then does the merge judge it. (A reset made
        // on purpose drops `meta` through `resetLocal`, so it never gets here.)
        if (
          adapter.progressOf !== undefined &&
          adapter.progressOf(local) < adapter.progressOf(theirs)
        ) {
          // The same verdicts as for a cloud that moved: `ask` waits for the player (and honours
          // their answer), `server` and `merged` take the cloud's part, `local` goes up.
          const verdict = decide(local, theirs);
          if (verdict.choice === "ask") askPlayer(local, theirs);
          if (verdict.choice === "server") {
            const agreed = await takeCloud(theirs, false);
            await remember(uid, server.revision, saveDigest(agreed));
            return;
          }
          if (verdict.choice === "merged") {
            await alive();
            await adapter.store(verdict.save);
            local = verdict.save;
          }
        }
        const sent = await push(uid, local, server.revision);
        if (sent.ok) return;
        server = noCloudCopy(sent.server);
        continue;
      }
      if (meta !== null && meta.digest === digest) {
        // The cloud moved, but this device has not changed since it last agreed with it: the cloud
        // copy is simply newer (another device played, spent coins, resumed a game). Take it as it
        // is. A merge would take the best of each counter and refund what the other device spent.
        // The local save is read again, in case play changed it while the cloud was answering. Only
        // when the cloud has at least as much progress: a copy that is behind (an old client's
        // empty upload) goes through the merge, so it can never spread to this device.
        const fresh = await adapter.load();
        if (saveDigest(fresh) === digest) {
          if (
            adapter.progressOf === undefined ||
            adapter.progressOf(theirs) >= adapter.progressOf(local)
          ) {
            const agreed = saveDigest(theirs) === digest ? local : await takeCloud(theirs, true);
            await remember(uid, server.revision, saveDigest(agreed));
            return;
          }
        } else {
          local = fresh;
          digest = saveDigest(local);
        }
      }
      const decision = decide(local, theirs);
      if (decision.choice === "ask") askPlayer(local, theirs);
      if (decision.choice === "server") {
        const agreed = await takeCloud(theirs, false);
        await remember(uid, server.revision, saveDigest(agreed));
        return;
      }
      if (decision.choice === "merged") {
        await alive();
        await adapter.store(decision.save);
        local = decision.save;
      } else if (digest === saveDigest(theirs)) {
        // Same content under another revision: just adopt the revision.
        await remember(uid, server.revision, digest);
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
      // Left or reset mid-pass: whoever did that has already set the status; a new pass follows.
      if (error instanceof Cancelled) {
        if (state.get().status === "syncing") patch({ status: "idle" });
        return;
      }
      // The cloud was switched off while the request was on its way (its error is `cloud_off`).
      if (await isOff()) return;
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
    async resetLocal(reset, options = {}) {
      if (!deps.configured) return void (await reset());
      // Before the erase: a crash in between leaves a device without a base, which only merges.
      epoch += 1;
      await deps.storage.remove(deps.metaKey).catch(() => undefined);
      // The erase of the cloud copy is a choice made now: it must be on record before the device
      // is empty, or a sync that runs meanwhile restores the cloud copy into it.
      const intend = async (): Promise<void> => {
        if (options.replaceCloud !== true || (await isOff())) return;
        // The uid is known from the session without a request; only a device that has not
        // signed in yet asks for a token (which may be slow), and a failure there just skips it.
        let uid = deps.auth.uid();
        if (uid === null) {
          await deps.auth.token().catch(() => undefined);
          uid = deps.auth.uid();
        }
        if (uid !== null) await writeForce(uid);
      };
      await intend();
      try {
        await reset();
      } finally {
        // After it: a pass that read the old save meanwhile must not leave its base behind, and a
        // pass that used up the choice with the old save must not have used it up for good.
        await intend();
        epoch += 1;
        await deps.storage.remove(deps.metaKey).catch(() => undefined);
      }
    },
    async forget() {
      override = null;
      // A pass still running must not store, upload or remember anything for the account just left.
      epoch += 1;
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
