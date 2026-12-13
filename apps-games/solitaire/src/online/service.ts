import type { StorageAdapter } from "@web-games/kit";
import { dailyDeal, optionsKey, parseDate, type VariantId } from "@web-games/solitaire-core";
import type { ProfileStore } from "../state/profile";
import { type AccountLinker, type AccountService, createAccount, errorLabel } from "./account";
import { isOnlineConfigured, type OnlineConfig } from "./config";
import { createSolitaireApi, type SolitaireApi } from "./net/api";
import { type Auth, createAuth, type GuestIdentity } from "./net/auth";
import { createFakeGuest, createFirebaseIdentity } from "./net/firebase-identity";
import { ApiError, createHttp, type FetchLike } from "./net/http";
import { createOutbox, type Outbox } from "./outbox";
import { createSignal, type Signal } from "./signal";
import { createSyncEngine, type SyncEngine } from "./sync/engine";
import type { WireLeaderboard, WireProfile } from "./wire";

export interface ProfileState {
  readonly status: "idle" | "loading" | "ready" | "error";
  readonly displayName: string | null;
  readonly errorCode: string | null;
}

export interface BoardView {
  readonly board: WireLeaderboard;
  /** Served from memory because the network failed. */
  readonly stale: boolean;
}

export interface DailyWin {
  readonly date: string;
  readonly variant: VariantId;
  /** The encoded winning move list. */
  readonly moves: string;
  readonly moveCount: number;
  readonly seconds: number;
  /** The seed the game was played on; it must be the certified daily seed of that date. */
  readonly seed: number;
  readonly optionsKey: string;
}

export interface OnlineServices {
  /** Whether this build has a backend and a way to sign in; false hides every online screen. */
  readonly configured: boolean;
  readonly account: AccountService;
  readonly auth: Auth;
  readonly api: SolitaireApi;
  readonly sync: SyncEngine;
  readonly outbox: Outbox;
  readonly profile: Signal<ProfileState>;
  /** True once the player turned online features on (an account kind is known). */
  enabled(): boolean;
  /** Reads the stored online state (no network) and then refreshes in the background. Never throws. */
  start(): Promise<void>;
  /** The app came back to the foreground or the network returned. */
  resume(): void;
  /** A game ended; sends a daily win and syncs the save. Never throws and never waits for the network. */
  gameWon(win: DailyWin | null): void;
  loadProfile(): Promise<WireProfile | null>;
  setDisplayName(name: string): Promise<WireProfile>;
  leaderboard(variant: VariantId, date: string): Promise<BoardView>;
}

export interface OnlineDeps {
  readonly config: OnlineConfig;
  readonly storage: StorageAdapter;
  readonly profileStore: ProfileStore;
  readonly fetch: FetchLike;
  readonly now: () => number;
  readonly identity?: GuestIdentity | undefined;
  /** Apple and Google sign-in; given with `identity` in tests, built from Firebase otherwise. */
  readonly linker?: AccountLinker | undefined;
  readonly schedule?: ((run: () => void, delayMs: number) => () => void) | undefined;
}

interface Identity {
  readonly guest: GuestIdentity;
  /** Null when only guests exist: the dev server's fake sign-in has no Apple or Google. */
  readonly linker: AccountLinker | null;
}

const identityFor = (config: OnlineConfig, deps: OnlineDeps): Identity | null => {
  if (deps.identity) return { guest: deps.identity, linker: deps.linker ?? null };
  if (config.fakeAuth) return { guest: createFakeGuest(), linker: null };
  if (config.firebase === null) return null;
  const { guest, account } = createFirebaseIdentity(config.firebase);
  return { guest, linker: account };
};

const LEADERBOARD_ROWS = 20;

export const createOnline = (deps: OnlineDeps): OnlineServices => {
  const { config } = deps;
  const identity = identityFor(config, deps);
  const configured = isOnlineConfigured(config) && identity !== null;
  const unavailable: GuestIdentity = {
    idToken: () => Promise.reject(new ApiError(0, "online_unavailable", "Online features are off")),
  };
  const auth = createAuth({
    base: config.apiBase,
    fetch: deps.fetch,
    identity: identity?.guest ?? unavailable,
    storage: deps.storage,
    now: deps.now,
  });
  const http = createHttp({
    base: config.apiBase,
    fetch: deps.fetch,
    token: () => auth.token(),
    onUnauthorized: () => auth.renew(),
  });
  const api = createSolitaireApi(http);
  const profile = createSignal<ProfileState>({
    status: "idle",
    displayName: null,
    errorCode: null,
  });
  const boards = new Map<string, WireLeaderboard>();

  // `enabled` and the account are defined together: the account's state is the source of truth.
  let account: AccountService;
  const enabled = (): boolean => configured && account.state.get().kind !== null;
  const sync = createSyncEngine({
    api,
    profile: deps.profileStore,
    storage: deps.storage,
    enabled,
    uid: () => auth.uid(),
    now: deps.now,
  });
  const outbox = createOutbox({
    api,
    storage: deps.storage,
    enabled,
    now: deps.now,
    schedule: deps.schedule,
  });
  const refresh = async (): Promise<void> => {
    await sync.sync("account");
    await outbox.flush();
  };
  const loadProfile = async (): Promise<WireProfile | null> => {
    if (!configured) return null;
    profile.set({ ...profile.get(), status: "loading", errorCode: null });
    try {
      const loaded = await api.profile();
      account.noteProfile(loaded);
      profile.set({ status: "ready", displayName: loaded.displayName, errorCode: null });
      return loaded;
    } catch (error) {
      profile.set({ ...profile.get(), status: "error", errorCode: errorLabel(error) });
      return null;
    }
  };
  account = createAccount({
    linker: identity?.linker ?? null,
    auth,
    api,
    storage: deps.storage,
    loadProfile,
    resetProfile: () => profile.set({ status: "idle", displayName: null, errorCode: null }),
    onSessionChanged: () => void refresh(),
    onLeft: async () => {
      boards.clear();
      await Promise.all([sync.forget(), outbox.clear()]);
    },
  });

  return {
    configured,
    account,
    auth,
    api,
    sync,
    outbox,
    profile,
    enabled,
    loadProfile,
    async start() {
      if (!configured) return;
      try {
        await Promise.all([account.hydrate(), outbox.hydrate(), sync.hydrate()]);
        if (!enabled()) return;
        void loadProfile();
        await refresh();
      } catch {
        // Offline start: everything stays on the device.
      }
    },
    resume() {
      if (enabled()) void refresh();
    },
    gameWon(win) {
      if (!enabled()) return;
      if (win !== null && isCertifiedDaily(win)) {
        // At least the server's plausibility floor; time is client-reported anyway.
        const timeMs = Math.min(
          24 * 60 * 60 * 1000,
          Math.max(1000, win.moveCount * 50, Math.floor(win.seconds) * 1000),
        );
        void outbox.submit({ date: win.date, variant: win.variant, moves: win.moves, timeMs });
      }
      void sync.sync("game");
    },
    async setDisplayName(name) {
      const updated = await api.setDisplayName(name.trim());
      account.noteProfile(updated);
      profile.set({ status: "ready", displayName: updated.displayName, errorCode: null });
      return updated;
    },
    async leaderboard(variant, date) {
      const key = `${date}|${variant}`;
      try {
        const board = await api.leaderboard(variant, date, LEADERBOARD_ROWS);
        boards.set(key, board);
        return { board, stale: false };
      } catch (error) {
        const cached = boards.get(key);
        if (cached !== undefined && error instanceof ApiError && error.isNetwork) {
          return { board: cached, stale: true };
        }
        throw error;
      }
    },
  };
};

/** Only the certified daily deal of a date is on the leaderboard; free play and old archives are not. */
const isCertifiedDaily = (win: DailyWin): boolean => {
  const date = parseDate(win.date);
  if (date === null) return false;
  const daily = dailyDeal(win.variant, date);
  return (
    daily !== null &&
    daily.deal.seed === win.seed &&
    optionsKey(daily.deal.options) === win.optionsKey
  );
};
