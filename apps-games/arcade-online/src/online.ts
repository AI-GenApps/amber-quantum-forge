import type { ArcadeProfile, VersionedSave } from "@web-games/arcade-contract";
import type { StorageAdapter } from "@web-games/kit";
import { type AccountService, createAccount, errorLabel } from "./account";
import type { AccountLinker } from "./account-types";
import { type ArcadeApi, createArcadeApi } from "./api";
import { type Auth, createAuth, type GuestIdentity } from "./auth";
import { isOnlineConfigured, type OnlineConfig } from "./config";
import { createDailyQueue, type DailyService } from "./daily-queue";
import { createFakeGuest, createFirebaseIdentity } from "./firebase-identity";
import { ApiError, createHttp, type FetchLike } from "./http";
import { onlineKeys } from "./keys";
import { createLeaderboard, type LeaderboardService } from "./leaderboard";
import { createSignal, type Signal } from "./signal";
import { createSync, type SyncService } from "./sync";
import type { SyncAdapter } from "./sync-merge";

export interface ProfileState {
  readonly status: "idle" | "loading" | "ready" | "error";
  readonly profile: ArcadeProfile | null;
  readonly errorCode: string | null;
}

/** Everything a game's online features need, for one game id. Safe to use when not configured. */
export interface ArcadeOnline {
  readonly gameId: string;
  /** False without a backend and a way to sign in: every service then answers "unavailable". */
  readonly configured: boolean;
  readonly profile: Signal<ProfileState>;
  loadProfile(): Promise<ArcadeProfile | null>;
  /** Sets the leaderboard name; throws `ApiError` (e.g. `bad_request` for a name the server refuses). */
  setDisplayName(name: string | null): Promise<ArcadeProfile>;
  readonly api: ArcadeApi;
  readonly auth: Auth;
  readonly account: AccountService;
  readonly sync: SyncService;
  readonly daily: DailyService;
  readonly leaderboard: LeaderboardService;
  /** Call on app start: reads what is stored, then (when configured) loads the profile, syncs and flushes the daily queue. */
  start(): Promise<void>;
  /** Call when the app comes back to the foreground. */
  resume(): Promise<void>;
  /** Call after a game ended (and its daily result was submitted): syncs the save and retries queued results. */
  afterGame(): Promise<void>;
}

export interface ArcadeOnlineDeps<Save extends VersionedSave> {
  readonly gameId: string;
  readonly config: OnlineConfig;
  readonly storage: StorageAdapter;
  readonly fetch: FetchLike;
  /** Milliseconds on any steady clock (`Date.now`); token expiry and backoff compare it with itself. */
  readonly now: () => number;
  /** The game's save plumbing (core `validateSave`, local read/write, optional merge). */
  readonly save: SyncAdapter<Save>;
  /**
   * Called after sign out or deletion with `wipeLocal`; the game erases its local save when true.
   * The online state of that profile (session, sync revision, queued results) is cleared anyway.
   */
  readonly onWipeLocal?: () => Promise<void> | void;
  readonly identity?: GuestIdentity | undefined;
  /** Apple and Google sign-in; given with `identity` in tests, built from Firebase otherwise. */
  readonly linker?: AccountLinker | undefined;
}

interface Identity {
  readonly guest: GuestIdentity;
  /** Null when only guests exist: the dev server's fake sign-in has no Apple or Google. */
  readonly linker: AccountLinker | null;
}

const identityFor = <Save extends VersionedSave>(
  deps: ArcadeOnlineDeps<Save>,
  fakeUidKey: string,
): Identity | null => {
  const { config } = deps;
  if (deps.identity) return { guest: deps.identity, linker: deps.linker ?? null };
  if (config.fakeAuth) return { guest: createFakeGuest(fakeUidKey), linker: null };
  if (config.firebase === null) return null;
  const { guest, account } = createFirebaseIdentity(config.firebase);
  return { guest, linker: account };
};

export const createArcadeOnline = <Save extends VersionedSave>(
  deps: ArcadeOnlineDeps<Save>,
): ArcadeOnline => {
  const { gameId, config } = deps;
  const keys = onlineKeys(gameId);
  const identity = identityFor(deps, keys.fakeUid);
  const configured = isOnlineConfigured(config) && identity !== null;
  const unavailable: GuestIdentity = {
    idToken: () => Promise.reject(new ApiError(0, "online_unavailable", "Online play is off")),
  };
  const auth = createAuth({
    base: config.apiBase,
    fetch: deps.fetch,
    identity: identity?.guest ?? unavailable,
    storage: deps.storage,
    now: deps.now,
    sessionKey: keys.session,
    // Without a backend nothing is ever stored, not even the "cloud is off" flag.
    ...(configured ? { pausedKey: keys.paused } : {}),
  });
  const http = createHttp({
    base: config.apiBase,
    fetch: deps.fetch,
    token: () => auth.token(),
    onUnauthorized: () => auth.renew(),
  });
  const api = createArcadeApi(http, gameId);
  const profile = createSignal<ProfileState>({ status: "idle", profile: null, errorCode: null });
  const sync = createSync({
    configured,
    api,
    auth,
    storage: deps.storage,
    metaKey: keys.syncMeta,
    forceKey: keys.syncForce,
    adapter: deps.save,
    now: deps.now,
  });
  const daily = createDailyQueue({
    configured,
    api,
    storage: deps.storage,
    queueKey: keys.dailyQueue,
    now: deps.now,
  });
  const leaderboard = createLeaderboard({ configured, api });

  const loadProfile = async (): Promise<ArcadeProfile | null> => {
    if (!configured) return null;
    // Cloud save off (after sign out or deletion): not an error, there is simply no profile.
    if (await auth.paused()) return null;
    profile.set({ ...profile.get(), status: "loading", errorCode: null });
    try {
      const loaded = await api.profile();
      account.noteProfile(loaded);
      profile.set({ status: "ready", profile: loaded, errorCode: null });
      return loaded;
    } catch (error) {
      profile.set({ ...profile.get(), status: "error", errorCode: errorLabel(error) });
      return null;
    }
  };

  const account = createAccount({
    gameId,
    configured,
    linker: identity?.linker ?? null,
    auth,
    api,
    storage: deps.storage,
    loadProfile,
    resetProfile: () => profile.set({ status: "idle", profile: null, errorCode: null }),
    onLeave: async ({ wipeLocal }) => {
      daily.dispose();
      await Promise.all([sync.forget(), daily.forget()]);
      if (wipeLocal) await deps.onWipeLocal?.();
    },
    // Another account: a choice made for the old one (erase the cloud save) must not follow.
    onUidChanged: async () => {
      await deps.storage.remove(keys.syncForce).catch(() => undefined);
    },
    // The player started again on purpose: now the save and the queued results may go up.
    onResumed: () => {
      void Promise.all([sync.run(), daily.flush(true)]);
    },
  });

  const refresh = async (): Promise<void> => {
    if (!configured) return;
    // Independent of each other and of play: a failure of one never stops the others.
    await Promise.all([
      daily.flush(true),
      sync.run().then(() => undefined),
      profile.get().status === "ready" ? Promise.resolve() : loadProfile().then(() => undefined),
    ]);
  };

  return {
    gameId,
    configured,
    profile,
    loadProfile,
    async setDisplayName(name) {
      if (!configured) throw new ApiError(0, "online_unavailable", "Online play is off");
      const updated = await api.setDisplayName(name);
      account.noteProfile(updated);
      profile.set({ status: "ready", profile: updated, errorCode: null });
      return updated;
    },
    api,
    auth,
    account,
    sync,
    daily,
    leaderboard,
    async start() {
      // Stored account details first: they need no network, so Settings can show them at once.
      await Promise.all([account.hydrate(), daily.hydrate()]);
      await refresh();
    },
    async resume() {
      await refresh();
    },
    async afterGame() {
      if (!configured) return;
      await Promise.all([sync.run(), daily.flush(false)]);
    },
  };
};
