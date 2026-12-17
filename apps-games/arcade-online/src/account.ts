import type { ArcadeProfile, SocialProvider } from "@web-games/arcade-contract";
import { CONFLICT_CODES, kindOf, orderProviders, storedLogins } from "./account-logins";
import type {
  AccountAction,
  AccountDeps,
  AccountKind,
  AccountLinker,
  AccountService,
  AccountState,
  DeleteAccountOptions,
  LinkOutcome,
  ProviderEmail,
} from "./account-types";
import { ApiError } from "./http";
import { onlineKeys } from "./keys";
import { createSignal } from "./signal";

export type { AccountService } from "./account-types";

const KINDS: readonly AccountKind[] = ["guest", "apple", "google"];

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
  const keys = onlineKeys(deps.gameId);
  const state = createSignal<AccountState>({
    phase: "idle",
    action: null,
    provider: null,
    kind: null,
    providers: [],
    emails: [],
    errorCode: null,
    paused: false,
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
    remember(keys.accountKind, kind);
  };
  const setLogins = (
    providers: readonly SocialProvider[],
    emails: readonly ProviderEmail[],
  ): void => {
    patch({ providers, emails });
    remember(keys.accountProviders, providers.length === 0 ? null : JSON.stringify(providers));
    remember(keys.accountEmails, emails.length === 0 ? null : JSON.stringify(emails));
  };

  /**
   * A guest has no logins; a saved account asks Firebase (on the device), keeping what is stored
   * when that fails. Apple or Google as the account kind always counts as linked.
   */
  const syncLogins = async (
    kind: AccountKind,
    known: readonly SocialProvider[] = [],
  ): Promise<void> => {
    if (kind === "guest") {
      setLogins([], []);
      return;
    }
    const fromServer = orderProviders([...known, kind], kind);
    if (deps.linker === null) {
      setLogins(fromServer, state.get().emails);
      return;
    }
    try {
      const [listed, found] = await Promise.all([
        deps.linker.currentProviders(),
        deps.linker.currentEmails(),
      ]);
      if (state.get().kind !== kind) return;
      const providers = orderProviders([...listed, ...fromServer], kind);
      const emails = providers.flatMap((provider) =>
        found.filter((entry) => entry.provider === provider && entry.email.trim() !== ""),
      );
      setLogins(providers, emails);
    } catch {
      // Offline or Firebase not ready: the server's list is still true.
      if (state.get().kind === kind) setLogins(fromServer, state.get().emails);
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
    const wasPaused = state.get().paused || (await deps.auth.paused());
    const before = deps.auth.uid();
    await deps.auth.reexchange();
    patch({ paused: false });
    if (deps.auth.uid() !== before) await deps.onUidChanged?.();
    if ((await deps.loadProfile()) === null) {
      throw new ApiError(0, "profile_load_failed", "The profile could not be loaded");
    }
    // The server reads the providers from the token; trust Firebase if it still says guest.
    if (state.get().kind === "guest") {
      const [provider] = (await deps.linker?.currentProviders().catch(() => [])) ?? [];
      if (provider) {
        setKind(provider);
        await syncLogins(provider);
      }
    }
    if (wasPaused) deps.onResumed?.();
  };

  /**
   * Pauses first, then drops the API session: while the session is gone but nothing is paused, a
   * sync that is running (or starts) signs in a new guest on its own and uploads to it. The pause
   * is what stops the token and every upload; a pass that began before it ends without storing,
   * uploading or remembering anything (`onLeave` sees to that).
   */
  const leave = async (wipeLocal: boolean): Promise<void> => {
    // Keep the device's progress, but upload nothing and sign in nobody until the player says so.
    await deps.auth.pause();
    await deps.auth.signOut();
    patch({ paused: true });
    deps.resetProfile();
    setKind(null);
    setLogins([], []);
    await deps.linker?.signOut().catch(() => undefined);
    await deps.onLeave?.({ wipeLocal });
  };

  const linker = (): AccountLinker => {
    if (deps.linker === null) throw new ApiError(0, "sign_in_unavailable", "Sign in is off");
    return deps.linker;
  };

  return {
    state,
    canSignIn: deps.linker !== null,
    async hydrate() {
      const paused = await deps.auth.paused();
      if (paused !== state.get().paused) patch({ paused });
      if (state.get().kind !== null) return;
      const [stored, providers, emails] = await Promise.all(
        [keys.accountKind, keys.accountProviders, keys.accountEmails].map((key) =>
          deps.storage.get(key).catch(() => null),
        ),
      );
      const kind = KINDS.find((entry) => entry === stored);
      if (kind === undefined || state.get().kind !== null) return;
      patch({ kind, ...storedLogins(kind, providers, emails) });
    },
    noteProfile(profile: ArcadeProfile) {
      const kind = kindOf(profile.linkedProviders);
      setKind(kind);
      void syncLogins(kind, profile.linkedProviders);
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
    signOut: () => run("signOut", null, () => leave(false)),
    deleteAccount: (options: DeleteAccountOptions = {}) =>
      run("delete", null, async () => {
        // Pause first, so no sync signs in or uploads while the profile is being deleted; the
        // request itself is signed with the token taken before.
        const wasOff = state.get().paused;
        const token = await deps.auth.tokenWhilePaused();
        await deps.auth.pause();
        try {
          await deps.api.deleteAccount(token);
        } catch (error) {
          // Already gone on the server (an earlier attempt got through): finish signing out.
          if (!(error instanceof ApiError && error.status === 404)) {
            // The server answered with a refusal: not deleted, the account goes on as it was, and
            // the sync that the pause stopped runs again. No answer at all (the network failed)
            // tells nothing: the request may have got through, so it stays paused (a sync could
            // otherwise recreate the account) and the error is shown, ready for a retry.
            if (error instanceof ApiError && error.status > 0 && !wasOff) {
              await deps.auth.resume();
              deps.onResumed?.();
            }
            throw error;
          }
        }
        await leave(options.wipeLocal === true);
      }),
    startFresh: () =>
      run("startFresh", null, async () => {
        // Only after sign out or deletion. A new guest has an empty profile; the sync then uploads
        // what this device kept.
        if (deps.configured === false) return;
        if (!state.get().paused && !(await deps.auth.paused())) return;
        await adoptNewSession();
      }),
    dismissError() {
      if (state.get().phase === "failed") patch({ phase: "idle", action: null, errorCode: null });
    },
  };
};
