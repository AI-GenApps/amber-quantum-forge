import type { StorageAdapter } from "@web-games/kit";
import {
  migrateSaveData,
  parseSave,
  SAVE_VERSION,
  type SolitaireSave,
  type VariantId,
} from "@web-games/solitaire-core";
import type { ProfileStore } from "../../state/profile";
import type { SolitaireApi } from "../net/api";
import { ApiError } from "../net/http";
import { createSignal, type Signal } from "../signal";
import type { WireSave } from "../wire";
import { type BaseGames, basePrints, hasProgress, mergeSaves, type Side, saveHash } from "./merge";

export const SYNC_KEY = "solitaire.online.sync";
/** Rounds of "the cloud copy changed under us, merge and retry" before giving up until next time. */
const MAX_ROUNDS = 4;

export type SyncPhase = "idle" | "syncing" | "offline" | "error" | "conflict";
export type SyncReason = "start" | "resume" | "game" | "manual" | "account" | "erase";

export interface SyncState {
  readonly phase: SyncPhase;
  readonly lastSyncedAt: number | null;
  readonly errorCode: string | null;
  /** Variants with an unfinished game on both sides; set while `phase` is `conflict`. */
  readonly conflict: readonly VariantId[];
}

export type ConflictChoice = "device" | "cloud";

export interface SyncEngine {
  readonly state: Signal<SyncState>;
  /** Never throws and never blocks play; does nothing while online features are off. */
  sync(reason: SyncReason): Promise<void>;
  /** Settles a `conflict`: which side's unfinished games and settings win (progress is merged either way). */
  resolve(choice: ConflictChoice): Promise<void>;
  /** Reads the last sync time from this device; touches no network. */
  hydrate(): Promise<void>;
  /** Drops the sync bookmark (sign out, account deletion); the local save is untouched. */
  forget(): Promise<void>;
}

export interface SyncDeps {
  readonly api: SolitaireApi;
  readonly profile: ProfileStore;
  readonly storage: StorageAdapter;
  /** True once the player turned online features on. */
  readonly enabled: () => boolean;
  /** The signed-in uid, known after the first authenticated call. */
  readonly uid: () => string | null;
  readonly now: () => number;
}

interface SyncMeta {
  readonly uid: string;
  readonly revision: number;
  readonly hash: string;
  readonly games: BaseGames;
  readonly syncedAt: number;
}

const readMeta = (raw: string | null): SyncMeta | null => {
  if (raw === null) return null;
  try {
    const value = JSON.parse(raw) as Partial<SyncMeta>;
    return typeof value.uid === "string" &&
      typeof value.revision === "number" &&
      typeof value.hash === "string" &&
      typeof value.syncedAt === "number" &&
      typeof value.games === "object" &&
      value.games !== null
      ? (value as SyncMeta)
      : null;
  } catch {
    return null;
  }
};

/** The cloud payload as a save, or why not: `newer` came from a newer app version. */
const decode = (wire: WireSave): SolitaireSave | "newer" | null => {
  if (wire.schemaVersion > SAVE_VERSION) return "newer";
  try {
    return parseSave(migrateSaveData(wire.payload, wire.schemaVersion));
  } catch {
    return null;
  }
};

const idle: SyncState = { phase: "idle", lastSyncedAt: null, errorCode: null, conflict: [] };

export const createSyncEngine = (deps: SyncDeps): SyncEngine => {
  const state = createSignal<SyncState>(idle);
  let running: Promise<void> | null = null;
  let again = false;
  let awaitingChoice = false;

  const patch = (change: Partial<SyncState>): void => state.set({ ...state.get(), ...change });

  const loadMeta = async (uid: string): Promise<SyncMeta | null> => {
    const meta = readMeta(await deps.storage.get(SYNC_KEY).catch(() => null));
    return meta !== null && meta.uid === uid ? meta : null;
  };
  const remember = async (uid: string, revision: number, save: SolitaireSave): Promise<void> => {
    const syncedAt = deps.now();
    const meta: SyncMeta = {
      uid,
      revision,
      hash: saveHash(save),
      games: basePrints(save),
      syncedAt,
    };
    await deps.storage.set(SYNC_KEY, JSON.stringify(meta)).catch(() => undefined);
    patch({ phase: "idle", lastSyncedAt: syncedAt, errorCode: null, conflict: [] });
  };

  /** Puts the synced save on this device; changes made while the request ran are merged in. */
  const adopt = (save: SolitaireSave, snapshot: SolitaireSave): void => {
    const current = deps.profile.get();
    if (saveHash(current) === saveHash(save)) return;
    deps.profile.update((live) =>
      live === snapshot ? save : mergeSaves(live, save, { prefer: "local" }).save,
    );
  };

  const attempt = async (resolveWith: Side | null): Promise<void> => {
    let server = await deps.api.getSave();
    for (let round = 0; round < MAX_ROUNDS; round++) {
      const uid = deps.uid();
      if (uid === null) return;
      const meta = await loadMeta(uid);
      const local = deps.profile.get();
      const revision = server?.revision ?? 0;
      const cloud = server === null ? null : decode(server);
      if (cloud === "newer") {
        patch({ phase: "error", errorCode: "app_outdated" });
        return;
      }
      if (server !== null && cloud === null) {
        patch({ phase: "error", errorCode: "cloud_save_unreadable" });
        return;
      }

      let next: SolitaireSave;
      if (cloud === null) {
        if (!hasProgress(local)) {
          await remember(uid, 0, local);
          return;
        }
        next = local;
      } else if (meta !== null && meta.revision === revision) {
        if (meta.hash === saveHash(local)) {
          await remember(uid, revision, local);
          return;
        }
        next = local;
      } else {
        const untouched = meta !== null && meta.hash === saveHash(local);
        if (untouched || !hasProgress(local)) {
          adopt(cloud, local);
          await remember(uid, revision, cloud);
          return;
        }
        const merged = mergeSaves(local, cloud, {
          prefer: resolveWith ?? "local",
          base: meta?.games ?? null,
        });
        if (merged.conflicts.length > 0 && resolveWith === null) {
          awaitingChoice = true;
          patch({ phase: "conflict", errorCode: null, conflict: merged.conflicts });
          return;
        }
        if (saveHash(merged.save) === saveHash(cloud)) {
          adopt(merged.save, local);
          await remember(uid, revision, cloud);
          return;
        }
        next = merged.save;
      }

      const outcome = await deps.api.putSave({
        baseRevision: revision,
        schemaVersion: SAVE_VERSION,
        payload: next,
      });
      if (outcome.ok) {
        const stored = decode(outcome.save);
        const kept = stored === "newer" || stored === null ? next : stored;
        adopt(kept, local);
        await remember(uid, outcome.save.revision, kept);
        return;
      }
      server = outcome.server;
    }
    patch({ phase: "error", errorCode: "save_conflict_retry" });
  };

  const run = async (resolveWith: Side | null): Promise<void> => {
    patch({ phase: "syncing", errorCode: null });
    try {
      await attempt(resolveWith);
    } catch (error) {
      if (error instanceof ApiError && error.isNetwork) patch({ phase: "offline" });
      else
        patch({
          phase: "error",
          errorCode: error instanceof ApiError ? error.code : "sync_failed",
        });
    }
    if (state.get().phase === "syncing") patch({ phase: "idle" });
  };

  const drain = (resolveWith: Side | null): Promise<void> => {
    if (running !== null) {
      again = true;
      return running;
    }
    running = (async () => {
      let side = resolveWith;
      do {
        again = false;
        await run(side);
        side = null;
      } while (again);
    })().finally(() => {
      running = null;
    });
    return running;
  };

  return {
    state,
    sync(_reason) {
      if (!deps.enabled()) return Promise.resolve();
      return drain(null);
    },
    resolve(choice) {
      if (!awaitingChoice || !deps.enabled()) return Promise.resolve();
      awaitingChoice = false;
      return drain(choice === "device" ? "local" : "server");
    },
    async hydrate() {
      const meta = readMeta(await deps.storage.get(SYNC_KEY).catch(() => null));
      if (meta !== null) patch({ lastSyncedAt: meta.syncedAt });
    },
    async forget() {
      awaitingChoice = false;
      await deps.storage.remove(SYNC_KEY).catch(() => undefined);
      state.set(idle);
    },
  };
};
