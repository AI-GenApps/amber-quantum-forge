import { CONFLICT_CODES, orderProviders, storedLogins } from "./account-logins";
import type {
  AccountAction,
  AccountDeps,
  AccountLinker,
  AccountService,
  AccountState,
  LinkOutcome,
  ProviderEmail,
  SocialProvider,
} from "./account-types";
import { ApiError } from "./net/http";
import { createSignal } from "./signal";
import { type AccountKind, KINDS } from "./wire";

export { CONFLICT_CODES, orderProviders } from "./account-logins";
export type {
  AccountDeps,
  AccountLinker,
  AccountService,
  LinkOutcome,
  ProviderEmail,
  SignInOutcome,
  SocialProvider,
} from "./account-types";

export const KIND_KEY = "solitaire.online.account-kind";
export const EMAILS_KEY = "solitaire.online.account-emails";
export const PROVIDERS_KEY = "solitaire.online.account-providers";
export const NAME_KEY = "solitaire.online.display-name";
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
    displayName: null,
    providers: [],
    emails: [],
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
  const setDisplayName = (displayName: string | null): void => {
    patch({ displayName });
    remember(NAME_KEY, displayName);
  };
  const setLogins = (
    providers: readonly SocialProvider[],
    emails: readonly ProviderEmail[],
  ): void => {
    patch({ providers, emails });
    remember(PROVIDERS_KEY, providers.length === 0 ? null : JSON.stringify(providers));
    remember(EMAILS_KEY, emails.length === 0 ? null : JSON.stringify(emails));
  };
  /**
   * A guest has no logins; a saved account asks Firebase (on the device), keeping what is stored
   * when that fails. Apple or Google as the account kind always counts as linked.
   */
  const syncLogins = async (kind: AccountKind): Promise<void> => {
    if (kind === "guest") {
      setLogins([], []);
      return;
    }
    if (deps.linker === null) return;
    try {
      const [listed, found] = await Promise.all([
        deps.linker.currentProviders(),
        deps.linker.currentEmails(),
      ]);
      if (state.get().kind !== kind) return;
      const providers = orderProviders(
        kind === "apple" || kind === "google" ? [...listed, kind] : listed,
        kind,
      );
      const emails = providers.flatMap((provider) =>
        found.filter((entry) => entry.provider === provider && entry.email.trim() !== ""),
      );
      setLogins(providers, emails);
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
      const [provider] = (await deps.linker?.currentProviders().catch(() => [])) ?? [];
      if (provider) setKind(provider);
    }
    const { kind } = state.get();
    if (kind !== null) await syncLogins(kind);
    deps.onSessionChanged();
  };

  /** Drops the API session first: a token that outlives the player would recreate an empty one. */
  const leave = async (): Promise<void> => {
    await deps.auth.signOut();
    deps.resetProfile();
    await deps.onLeft();
    setKind(null);
    setDisplayName(null);
    setLogins([], []);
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
      const [stored, displayName, providers, emails] = await Promise.all(
        [KIND_KEY, NAME_KEY, PROVIDERS_KEY, EMAILS_KEY].map((key) =>
          deps.storage.get(key).catch(() => null),
        ),
      );
      const kind = KINDS.find((entry) => entry === stored);
      if (kind === undefined || state.get().kind !== null) return;
      patch({
        kind,
        displayName: displayName || null,
        ...storedLogins(kind, providers, emails),
      });
    },
    noteProfile(profile) {
      const kind = profile.account?.kind ?? "guest";
      setKind(kind);
      setDisplayName(profile.displayName);
      void syncLogins(kind);
    },
    enable: () =>
      run("enable", null, async () => {
        await deps.auth.token();
        if ((await deps.loadProfile()) === null) {
          throw new ApiError(0, "profile_load_failed", "The profile could not be loaded");
        }
        deps.onSessionChanged();
      }),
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
    addLogin: (provider) =>
      run("addLogin", provider, async () => {
        let outcome: LinkOutcome;
        try {
          outcome = await linker().link(provider);
        } catch (error) {
          const code = (error as { code?: unknown } | null)?.code;
          if (typeof code !== "string" || !CONFLICT_CODES.has(code)) throw error;
          patch({ phase: "taken" });
          return;
        }
        if (outcome.status === "cancelled") return;
        if (outcome.status === "conflict") {
          // Never switch silently, never merge: the other profile stays where it is.
          patch({ phase: "taken" });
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
    dismissTaken() {
      if (state.get().phase === "taken") {
        patch({ phase: "idle", action: null, provider: null, errorCode: null });
      }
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
