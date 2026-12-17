import type { StorageAdapter } from "@web-games/kit";
import { ApiError, type FetchLike } from "./http";

/** Signs the guest in (Firebase anonymous) and returns a fresh Firebase ID token. */
export interface GuestIdentity {
  /** `forceRefresh` fetches a new token, so its claims carry a provider that was just linked. */
  idToken(forceRefresh?: boolean): Promise<string>;
}

interface AuthSession {
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly expiresAtMs: number;
  readonly uid: string;
}

export interface Auth {
  /** A valid API access token; signs in or refreshes first when needed. Throws `ApiError`. */
  token(): Promise<string>;
  /**
   * Like `token()`, but works while the cloud is paused: for the one request that must go out
   * then (deleting the account, which pauses first so that nothing else can sign in or upload).
   */
  tokenWhilePaused(): Promise<string>;
  /** Forces a refresh (after a 401). False when the guest could not be signed in again. */
  renew(): Promise<boolean>;
  /**
   * Replaces the stored API session by exchanging a freshly fetched Firebase ID token, e.g. after
   * the guest was linked to Apple or Google. Throws `ApiError`; the old session stays on failure.
   */
  reexchange(): Promise<void>;
  /** The uid of the API session, once there is one. */
  uid(): string | null;
  /** Forgets the API session (the Firebase user is the account service's business). */
  signOut(): Promise<void>;
  /**
   * True after sign out or deletion until the player starts again on purpose. While it is set no
   * guest is signed in on its own and `token()` fails with `cloud_off`, so a reload can never
   * re-create the account or upload what the device kept.
   */
  paused(): Promise<boolean>;
  /** Remembers (across reloads) that nothing may sign in or upload until `resume()`. */
  pause(): Promise<void>;
  /** The player chose to start again (new guest or sign in): automatic sign in works again. */
  resume(): Promise<void>;
}

export interface AuthDeps {
  readonly base: string;
  readonly fetch: FetchLike;
  readonly identity: GuestIdentity;
  readonly storage: StorageAdapter;
  readonly now: () => number;
  /** Where the API session is kept, e.g. `arcade.<gameId>.online.session`. */
  readonly sessionKey: string;
  /** Where the "cloud is off" flag is kept. Without it the flag lives in memory only. */
  readonly pausedKey?: string;
}

/** The error of every request made while the cloud is off (see `Auth.paused`). */
export const CLOUD_OFF = "cloud_off";

/** Renew this long before the access token expires. */
const RENEW_MARGIN_MS = 5 * 60_000;

/** The `sub` claim of a JWT, or null. The signature is the server's business. */
export const jwtSubject = (token: string): string | null => {
  const part = token.split(".")[1];
  if (part === undefined) return null;
  try {
    const json = atob(part.replace(/-/g, "+").replace(/_/g, "/"));
    const sub = (JSON.parse(json) as { sub?: unknown }).sub;
    return typeof sub === "string" && sub !== "" ? sub : null;
  } catch {
    return null;
  }
};

const readSession = (raw: string | null): AuthSession | null => {
  if (raw === null) return null;
  try {
    const value = JSON.parse(raw) as Partial<AuthSession>;
    const { accessToken, refreshToken, expiresAtMs, uid } = value;
    return typeof accessToken === "string" &&
      typeof refreshToken === "string" &&
      typeof expiresAtMs === "number" &&
      typeof uid === "string"
      ? { accessToken, refreshToken, expiresAtMs, uid }
      : null;
  } catch {
    return null;
  }
};

interface TokenAnswer {
  readonly accessToken?: unknown;
  readonly refreshToken?: unknown;
  readonly expiresIn?: unknown;
}

export const createAuth = (deps: AuthDeps): Auth => {
  let session: AuthSession | null = null;
  let loaded = false;
  let flight: Promise<AuthSession> | null = null;
  let pausedFlag: boolean | null = null;
  /** Bumped by `signOut`: a sign in or refresh that began before it must not bring the session back. */
  let generation = 0;

  const readPaused = async (): Promise<boolean> => {
    if (pausedFlag === null) {
      pausedFlag =
        deps.pausedKey === undefined
          ? false
          : (await deps.storage.get(deps.pausedKey).catch(() => null)) === "1";
    }
    return pausedFlag;
  };
  const writePaused = async (value: boolean): Promise<void> => {
    pausedFlag = value;
    if (deps.pausedKey === undefined) return;
    await (value
      ? deps.storage.set(deps.pausedKey, "1")
      : deps.storage.remove(deps.pausedKey)
    ).catch(() => undefined);
  };

  const post = async (path: string, body: unknown): Promise<TokenAnswer> => {
    let response: Response;
    try {
      response = await deps.fetch(`${deps.base}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(body),
      });
    } catch {
      throw new ApiError(0, "network_error", "The server could not be reached");
    }
    if (!response.ok) {
      throw new ApiError(response.status, `auth_${response.status}`, "Sign in failed");
    }
    try {
      return (await response.json()) as TokenAnswer;
    } catch {
      throw new ApiError(502, "auth_bad_answer", "Sign in returned no token");
    }
  };

  const adopt = async (
    answer: TokenAnswer,
    previousUid: string | null,
    born: number,
  ): Promise<AuthSession> => {
    // Signed out while the request was on its way: the answer belongs to a session that is gone.
    if (born !== generation) throw new ApiError(403, CLOUD_OFF, "Cloud save is off");
    const { accessToken, refreshToken, expiresIn } = answer ?? {};
    if (typeof accessToken !== "string" || typeof refreshToken !== "string") {
      throw new ApiError(502, "auth_bad_answer", "Sign in returned no token");
    }
    const uid = jwtSubject(accessToken) ?? previousUid;
    if (uid === null) throw new ApiError(502, "auth_bad_answer", "Sign in returned a bad token");
    const seconds = typeof expiresIn === "number" && expiresIn > 0 ? expiresIn : 3600;
    session = { accessToken, refreshToken, uid, expiresAtMs: deps.now() + seconds * 1000 };
    await deps.storage.set(deps.sessionKey, JSON.stringify(session)).catch(() => undefined);
    return session;
  };

  const guestSignIn = async (forceRefresh = false): Promise<AuthSession> => {
    const born = generation;
    let idToken: string;
    try {
      idToken = await deps.identity.idToken(forceRefresh);
    } catch (error) {
      if (error instanceof ApiError) throw error;
      const reason = (error as { code?: unknown } | null)?.code;
      throw new ApiError(
        0,
        "guest_sign_in_failed",
        typeof reason === "string" ? reason : "Guest sign-in is not available",
      );
    }
    return adopt(await post("/api/auth/exchange", { idToken }), null, born);
  };

  const refresh = async (current: AuthSession): Promise<AuthSession> => {
    const born = generation;
    try {
      return await adopt(
        await post("/api/auth/refresh", { refreshToken: current.refreshToken }),
        current.uid,
        born,
      );
    } catch (error) {
      if (born !== generation) throw new ApiError(403, CLOUD_OFF, "Cloud save is off");
      // Offline: the old token may still be good for a while.
      if (error instanceof ApiError && error.status === 0 && current.expiresAtMs > deps.now()) {
        return current;
      }
      if (error instanceof ApiError && error.status === 0) throw error;
      // The refresh token was refused: start over as a guest of the current Firebase user.
      session = null;
      await deps.storage.remove(deps.sessionKey).catch(() => undefined);
      return guestSignIn();
    }
  };

  const ensure = async (force: boolean, whilePaused = false): Promise<AuthSession> => {
    if (!whilePaused && (await readPaused()))
      throw new ApiError(403, CLOUD_OFF, "Cloud save is off");
    if (!loaded) {
      loaded = true;
      session = readSession(await deps.storage.get(deps.sessionKey).catch(() => null));
    }
    if (session !== null && !force && session.expiresAtMs - deps.now() > RENEW_MARGIN_MS) {
      return session;
    }
    flight ??= (session !== null ? refresh(session) : guestSignIn()).finally(() => {
      flight = null;
    });
    return flight;
  };

  return {
    async token() {
      return (await ensure(false)).accessToken;
    },
    async tokenWhilePaused() {
      return (await ensure(false, true)).accessToken;
    },
    async renew() {
      try {
        await ensure(true);
        return true;
      } catch {
        return false;
      }
    },
    async reexchange() {
      loaded = true;
      await flight?.catch(() => undefined);
      flight = guestSignIn(true).finally(() => {
        flight = null;
      });
      await flight;
      // Signing in on purpose is what ends the pause; a failed sign in leaves it as it was.
      await writePaused(false);
    },
    paused: readPaused,
    pause: () => writePaused(true),
    resume: () => writePaused(false),
    uid: () => session?.uid ?? null,
    async signOut() {
      generation += 1;
      session = null;
      loaded = true;
      await deps.storage.remove(deps.sessionKey).catch(() => undefined);
    },
  };
};
