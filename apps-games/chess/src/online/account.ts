import type { StorageAdapter } from "@web-games/kit";
import { createSignal, type Signal } from "../state/signal";
import type { ChessApi } from "./net/api";
import type { Auth } from "./net/auth";
import { ApiError } from "./net/http";
import type { AccountKind, WireProfile } from "./wire";

export type SocialProvider = "apple" | "google";

export type LinkOutcome =
  | { readonly status: "linked" }
  | { readonly status: "cancelled" }
  /** The credential already belongs to another account; `switchToSaved` signs in with it. */
  | { readonly status: "conflict"; readonly switchToSaved: () => Promise<void> };

export type SignInOutcome = { readonly status: "signedIn" } | { readonly status: "cancelled" };

/** What the identity provider (Firebase and the native Apple and Google sheets) must offer. */
export interface AccountLinker {
  /** Links Apple or Google to the current guest, so the uid and everything on it stay. */
  link(provider: SocialProvider): Promise<LinkOutcome>;
  /** Signs in to a saved profile, replacing the current guest. */
  signIn(provider: SocialProvider): Promise<SignInOutcome>;
  signOut(): Promise<void>;
  /** The provider Firebase lists on the signed-in user; a fallback when the server still says guest. */
  currentProvider(): Promise<SocialProvider | null>;
  /**
   * The email of the signed-in Apple or Google account (Apple's relay address when the player
   * hides theirs), or null when there is none. Read on the device only: it is never sent to us.
   */
  currentEmail(): Promise<string | null>;
}

type AccountAction = "link" | "signIn" | "switch" | "signOut" | "delete";

interface AccountState {
  /** `conflict`: the credential has a saved profile; `switchToSaved` or `keepGuest` resolves it. */
  readonly phase: "idle" | "working" | "conflict" | "failed";
  readonly action: AccountAction | null;
  readonly provider: SocialProvider | null;
  /** Known after a profile loaded, or from the last one stored on this device; null before. */
  readonly kind: AccountKind | null;
  /** The username last loaded or stored on this device, so offline Settings can show it. */
  readonly username: string | null;
  /** Email of the signed-in Apple or Google account, kept on this device only; null if none. */
  readonly email: string | null;
  readonly errorCode: string | null;
}

export interface AccountService {
  readonly state: Signal<AccountState>;
  /** Whether Apple and Google sign-in is available in this build. */
  readonly canSignIn: boolean;
  /** Reads the stored account kind; touches no network (Settings is an offline screen). */
  hydrate(): Promise<void>;
  /** The profile that was just loaded tells which account is in use. */
  noteProfile(profile: WireProfile): void;
  /** Guest: save the profile by linking Apple or Google. */
  save(provider: SocialProvider): Promise<void>;
  /** Fresh install: sign in to a saved profile. */
  signIn(provider: SocialProvider): Promise<void>;
  /** After a conflict: sign in with the credential that already has a profile. */
  switchToSaved(): Promise<void>;
  keepGuest(): void;
  signOut(): Promise<void>;
  /** Deletes the online profile (server, Firebase user) and returns to a fresh guest. */
  deleteAccount(): Promise<void>;
  dismissError(): void;
}

export interface AccountDeps {
  readonly linker: AccountLinker | null;
  readonly auth: Auth;
  readonly api: ChessApi;
  readonly storage: StorageAdapter;
  /** Loads the profile into the profile signal; null when that failed. */
  readonly loadProfile: () => Promise<WireProfile | null>;
  /** Forgets the loaded profile, so the next online use signs in a fresh guest. */
  readonly resetProfile: () => void;
}

export const KIND_KEY = "chess.online.account-kind";
export const EMAIL_KEY = "chess.online.account-email";
export const USERNAME_KEY = "chess.online.username";
const KINDS: readonly AccountKind[] = ["guest", "apple", "google", "other"];

/** A short, user-quotable reason, e.g. "guest_sign_in_failed (auth/network-request-failed)". */
export const errorLabel = (error: unknown): string => {
  if (error instanceof ApiError) {
    return error.code === "guest_sign_in_failed" && error.message.startsWith("auth/")
      ? `${error.code} (${error.message})`
      : error.code;
  }
  const code = (error as { code?: unknown } | null)?.code;
  if (typeof code === "string" && code !== "") return code;
  // Native plugin rejections often carry only a message; show a short form so it can be reported.
  const message = (error as { message?: unknown } | null)?.message;
  return typeof message === "string" && message.trim() !== ""
    ? `error: ${message.trim().slice(0, 80)}`
    : "network_error";
};

export const createAccount = (deps: AccountDeps): AccountService => {
  const state = createSignal<AccountState>({
    phase: "idle",
    action: null,
    provider: null,
    kind: null,
    username: null,
    email: null,
    errorCode: null,
  });
  let pending: (() => Promise<void>) | null = null;

  const patch = (change: Partial<AccountState>): void => state.set({ ...state.get(), ...change });
  /** Keeps a value on the device (or forgets it); storage trouble never reaches the player. */
  const remember = (key: string, value: string | null): void => {
    const stored = value === null ? deps.storage.remove(key) : deps.storage.set(key, value);
    void stored.catch(() => undefined);
  };
  const setKind = (kind: AccountKind | null): void => {
    patch({ kind });
    remember(KIND_KEY, kind);
  };
  const setUsername = (username: string | null): void => {
    patch({ username });
    remember(USERNAME_KEY, username);
  };
  const setEmail = (email: string | null): void => {
    patch({ email });
    remember(EMAIL_KEY, email);
  };
  /** A guest has no email; a saved account asks Firebase (on the device), keeping the old value on failure. */
  const syncEmail = async (kind: AccountKind): Promise<void> => {
    if (kind === "guest") {
      setEmail(null);
      return;
    }
    if (deps.linker === null) return;
    try {
      const email = (await deps.linker.currentEmail())?.trim() ?? "";
      if (state.get().kind === kind) setEmail(email === "" ? null : email);
    } catch {
      // Offline or Firebase not ready: what is stored stays.
    }
  };

  /** One action at a time; a thrown error becomes the `failed` state with its code. */
  const run = async (
    action: AccountAction,
    provider: SocialProvider | null,
    work: () => Promise<void>,
  ): Promise<void> => {
    if (state.get().phase === "working") return;
    patch({ phase: "working", action, provider, errorCode: null });
    try {
      await work();
    } catch (error) {
      patch({ phase: "failed", errorCode: errorLabel(error) });
      return;
    }
    if (state.get().phase === "working") patch({ phase: "idle", action: null });
  };

  /** The Firebase user changed: new API session (fresh ID token), then the profile it belongs to. */
  const adoptNewSession = async (): Promise<void> => {
    await deps.auth.reexchange();
    if ((await deps.loadProfile()) === null) {
      throw new ApiError(0, "profile_load_failed", "The profile could not be loaded");
    }
    // The server reads the provider from the token; trust Firebase if it still says guest.
    if (state.get().kind === "guest") {
      const provider = await deps.linker?.currentProvider().catch(() => null);
      if (provider) {
        setKind(provider);
        await syncEmail(provider);
      }
    }
  };

  /** Drops the API session first: a token that outlives the player would recreate an empty one. */
  const leave = async (): Promise<void> => {
    await deps.auth.signOut();
    deps.resetProfile();
    setKind(null);
    setUsername(null);
    setEmail(null);
    await deps.linker?.signOut();
  };

  const linker = (): AccountLinker => {
    if (deps.linker === null) throw new ApiError(0, "sign_in_unavailable", "Sign in is off");
    return deps.linker;
  };

  return {
    state,
    canSignIn: deps.linker !== null,
    async hydrate() {
      if (state.get().kind !== null) return;
      const [stored, username, email] = await Promise.all(
        [KIND_KEY, USERNAME_KEY, EMAIL_KEY].map((key) => deps.storage.get(key).catch(() => null)),
      );
      const kind = KINDS.find((entry) => entry === stored);
      if (kind === undefined || state.get().kind !== null) return;
      patch({ kind, username: username || null, email: kind === "guest" ? null : email || null });
    },
    noteProfile(profile) {
      const kind = profile.account?.kind ?? "guest";
      setKind(kind);
      setUsername(profile.nickname);
      void syncEmail(kind);
    },
    save: (provider) =>
      run("link", provider, async () => {
        const outcome = await linker().link(provider);
        if (outcome.status === "cancelled") return;
        if (outcome.status === "conflict") {
          pending = outcome.switchToSaved;
          patch({ phase: "conflict" });
          return;
        }
        await adoptNewSession();
      }),
    signIn: (provider) =>
      run("signIn", provider, async () => {
        if ((await linker().signIn(provider)).status === "cancelled") return;
        await adoptNewSession();
      }),
    switchToSaved() {
      const switchNow = pending;
      if (switchNow === null) return Promise.resolve();
      return run("switch", state.get().provider, async () => {
        await switchNow();
        pending = null;
        await adoptNewSession();
      });
    },
    keepGuest() {
      pending = null;
      patch({ phase: "idle", action: null, provider: null, errorCode: null });
    },
    signOut: () => run("signOut", null, leave),
    deleteAccount: () =>
      run("delete", null, async () => {
        try {
          await deps.api.deleteAccount();
        } catch (error) {
          // Already gone on the server (an earlier attempt got through): finish signing out.
          if (!(error instanceof ApiError && error.status === 404)) throw error;
        }
        await leave();
      }),
    dismissError() {
      if (state.get().phase === "failed") patch({ phase: "idle", action: null, errorCode: null });
    },
  };
};
