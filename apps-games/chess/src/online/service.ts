import type { StorageAdapter } from "@web-games/kit";
import { createSignal, type Signal } from "../state/signal";
import { type AccountLinker, type AccountService, createAccount, errorLabel } from "./account";
import { type FirebaseWebConfig, isOnlineConfigured, type OnlineConfig } from "./config";
import { createRoomHost, createSearch, type RoomHost, type Search } from "./lobby";
import { type ChessApi, createChessApi } from "./net/api";
import { type Auth, createAuth, type GuestIdentity } from "./net/auth";
import { createMatchConnection, type MatchConnection, type SocketFactory } from "./net/connection";
import { createFakeGuest, createFirebaseIdentity } from "./net/firebase-identity";
import { ApiError, createHttp, type FetchLike } from "./net/http";
import { createOnlineSession } from "./session";
import type { OnlineSession } from "./session-types";
import type { WireProfile } from "./wire";

interface ProfileState {
  readonly status: "idle" | "loading" | "ready" | "error";
  readonly profile: WireProfile | null;
  /** The server still holds its generated `PlayerNNNN` name. */
  readonly needsNickname: boolean;
  readonly errorCode: string | null;
}

export interface OnlineServices {
  readonly configured: boolean;
  readonly profile: Signal<ProfileState>;
  loadProfile(): Promise<WireProfile | null>;
  setNickname(nickname: string): Promise<WireProfile>;
  search(): Search;
  roomHost(): RoomHost;
  readonly api: ChessApi;
  openSession(matchId: string): OnlineSession;
  readonly auth: Auth;
  /** Saving the profile with Apple or Google, switching to a saved one, signing out, deleting. */
  readonly account: AccountService;
  /** Origin to build invite links from, or null when the app has no web address (native). */
  readonly inviteOrigin: string | null;
}

export interface OnlineDeps {
  readonly config: OnlineConfig;
  readonly storage: StorageAdapter;
  readonly fetch: FetchLike;
  readonly socket: SocketFactory;
  /**
   * Milliseconds on the app's clock (`timing.nowMs`). The session only ever takes differences of
   * it, to age the server's clock numbers; token expiry compares it with itself.
   */
  readonly now: () => number;
  readonly newId: () => string;
  readonly identity?: GuestIdentity | undefined;
  /** Apple and Google sign-in; given with `identity` in tests, built from Firebase otherwise. */
  readonly linker?: AccountLinker | undefined;
  readonly inviteOrigin?: string | null;
}

const NICKNAME_MIN = 3;
export const NICKNAME_MAX = 20;
const GENERATED_NAME = /^Player\d{4}$/;

const FORBIDDEN = "<>&\"'`/\\";

/** The server's rule: 3 to 20 characters, no control characters, none of `<>&"'\`/\\`. */
export const validNickname = (value: string): boolean => {
  const chars = Array.from(value.trim().replace(/\s+/g, " "));
  return (
    chars.length >= NICKNAME_MIN &&
    chars.length <= NICKNAME_MAX &&
    chars.every((char) => {
      const code = char.codePointAt(0) ?? 0;
      return code >= 32 && code !== 127 && !FORBIDDEN.includes(char);
    })
  );
};

/** `http(s)://host` to the realtime route `ws(s)://host/api/chess/ws`. */
export const socketUrl = (apiBase: string): string =>
  `${apiBase.replace(/^http/, "ws")}/api/chess/ws`;

interface Identity {
  readonly guest: GuestIdentity;
  /** Null when only guests exist: the dev server's fake sign-in has no Apple or Google. */
  readonly linker: AccountLinker | null;
}

const identityFor = (config: OnlineConfig, deps: OnlineDeps): Identity | null => {
  if (deps.identity) return { guest: deps.identity, linker: deps.linker ?? null };
  if (config.fakeAuth) return { guest: createFakeGuest(), linker: null };
  const firebase: FirebaseWebConfig | null = config.firebase;
  if (firebase === null) return null;
  const { guest, account } = createFirebaseIdentity(firebase);
  return { guest, linker: account };
};

export const createOnline = (deps: OnlineDeps): OnlineServices => {
  const { config } = deps;
  const identity = identityFor(config, deps);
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
  });
  const http = createHttp({
    base: config.apiBase,
    fetch: deps.fetch,
    token: () => auth.token(),
    onUnauthorized: () => auth.renew(),
  });
  const api = createChessApi(http);
  const profile = createSignal<ProfileState>({
    status: "idle",
    profile: null,
    needsNickname: false,
    errorCode: null,
  });
  const account = createAccount({
    linker: identity?.linker ?? null,
    auth,
    api,
    storage: deps.storage,
    loadProfile: () => loadProfile(),
    resetProfile: () =>
      profile.set({ status: "idle", profile: null, needsNickname: false, errorCode: null }),
  });
  const ready = (value: WireProfile): WireProfile => {
    account.noteProfile(value);
    profile.set({
      status: "ready",
      profile: value,
      needsNickname: GENERATED_NAME.test(value.nickname),
      errorCode: null,
    });
    return value;
  };
  const loadProfile = async (): Promise<WireProfile | null> => {
    if (!configured) return null;
    profile.set({ ...profile.get(), status: "loading", errorCode: null });
    try {
      return ready(await api.profile());
    } catch (error) {
      profile.set({ ...profile.get(), status: "error", errorCode: errorLabel(error) });
      return null;
    }
  };
  return {
    configured,
    profile,
    api,
    auth,
    account,
    inviteOrigin: deps.inviteOrigin ?? null,
    loadProfile,
    async setNickname(nickname) {
      return ready(await api.setNickname(nickname.trim().replace(/\s+/g, " ")));
    },
    search: () => createSearch(api),
    roomHost: () => createRoomHost(api),
    openSession(matchId) {
      return createOnlineSession({
        api,
        matchId,
        now: deps.now,
        newId: deps.newId,
        connect: (handlers): MatchConnection =>
          createMatchConnection({
            ...handlers,
            url: socketUrl(config.apiBase),
            token: () => auth.token(),
            factory: deps.socket,
            matchId,
          }),
      });
    },
  };
};
