import type { StorageAdapter } from "@web-games/kit";
import { createSignal, type Signal } from "../state/signal";
import { type FirebaseWebConfig, isOnlineConfigured, type OnlineConfig } from "./config";
import { createRoomHost, createSearch, type RoomHost, type Search } from "./lobby";
import { type ChessApi, createChessApi } from "./net/api";
import { type Auth, createAuth, type GuestIdentity } from "./net/auth";
import { createMatchConnection, type MatchConnection, type SocketFactory } from "./net/connection";
import { createFakeGuest, createFirebaseGuest } from "./net/firebase-guest";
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
  readonly inviteOrigin?: string | null;
}

const NICKNAME_MIN = 3;
/** A short, user-quotable reason, e.g. "guest_sign_in_failed (auth/network-request-failed)". */
const errorLabel = (error: unknown): string => {
  if (!(error instanceof ApiError)) return "network_error";
  return error.code === "guest_sign_in_failed" && error.message.startsWith("auth/")
    ? `${error.code} (${error.message})`
    : error.code;
};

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

const guestFor = (config: OnlineConfig, given?: GuestIdentity): GuestIdentity | null => {
  if (given) return given;
  if (config.fakeAuth) return createFakeGuest();
  const firebase: FirebaseWebConfig | null = config.firebase;
  return firebase === null ? null : createFirebaseGuest(firebase);
};

export const createOnline = (deps: OnlineDeps): OnlineServices => {
  const { config } = deps;
  const identity = guestFor(config, deps.identity);
  const configured = isOnlineConfigured(config) && identity !== null;
  const unavailable: GuestIdentity = {
    idToken: () => Promise.reject(new ApiError(0, "online_unavailable", "Online play is off")),
  };
  const auth = createAuth({
    base: config.apiBase,
    fetch: deps.fetch,
    identity: identity ?? unavailable,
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
  const ready = (value: WireProfile): WireProfile => {
    profile.set({
      status: "ready",
      profile: value,
      needsNickname: GENERATED_NAME.test(value.nickname),
      errorCode: null,
    });
    return value;
  };
  return {
    configured,
    profile,
    api,
    auth,
    inviteOrigin: deps.inviteOrigin ?? null,
    async loadProfile() {
      if (!configured) return null;
      profile.set({ ...profile.get(), status: "loading", errorCode: null });
      try {
        return ready(await api.profile());
      } catch (error) {
        profile.set({
          ...profile.get(),
          status: "error",
          errorCode: errorLabel(error),
        });
        return null;
      }
    },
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
