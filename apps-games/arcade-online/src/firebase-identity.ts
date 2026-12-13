import type { SocialProvider } from "@web-games/arcade-contract";
import type { AuthCredential, Auth as FirebaseAuth, User } from "firebase/auth";
import { CONFLICT_CODES } from "./account-logins";
import type { AccountLinker, LinkOutcome, ProviderEmail, SignInOutcome } from "./account-types";
import type { GuestIdentity } from "./auth";
import type { FirebaseWebConfig } from "./config";

const SIGN_IN_TIMEOUT_MS = 15_000;

const withTimeout = <T>(work: Promise<T>, ms: number): Promise<T> =>
  new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject({ code: "auth/timeout" }), ms);
    work.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });

const errorCode = (error: unknown): string =>
  typeof error === "object" &&
  error !== null &&
  typeof (error as { code?: unknown }).code === "string"
    ? (error as { code: string }).code
    : "";

/** The player closed the Apple or Google sheet or the popup: not an error worth showing. */
const isCancelled = (error: unknown): boolean => {
  if (/popup-closed-by-user|cancelled-popup-request/.test(errorCode(error))) return true;
  const message =
    typeof error === "object" && error !== null
      ? String((error as { message?: unknown }).message)
      : "";
  // The native sheets reject with plain text: "The user canceled the sign-in flow.", or Apple's
  // "AuthorizationError error 1001".
  return /cancel|error 1001|error -5/i.test(message);
};

const PROVIDER_IDS: ReadonlyArray<readonly [string, SocialProvider]> = [
  ["apple.com", "apple"],
  ["google.com", "google"],
];

/** The Apple and Google logins on a Firebase user, in the order they were linked. */
const providersOf = (user: User | null): SocialProvider[] =>
  (user?.providerData ?? []).flatMap((info) => {
    const match = PROVIDER_IDS.find(([id]) => id === info.providerId);
    return match ? [match[1]] : [];
  });

interface Loaded {
  readonly auth: FirebaseAuth;
  readonly native: boolean;
}

export interface FirebaseIdentity {
  readonly guest: GuestIdentity;
  readonly account: AccountLinker;
}

/**
 * Firebase anonymous sign-in and the linking of that guest to Apple or Google. The SDKs are loaded
 * on first use so offline play never pays for them (or touches the network). Firebase keeps the
 * user in IndexedDB, so the same guest comes back after a restart.
 *
 * `initializeAuth` with explicit persistence (rather than `getAuth`) matters inside the iOS app:
 * `getAuth` also wires the popup/redirect resolver, which never settles in a WKWebView served
 * from `capacitor://`, so sign-in hung forever. The web popup passes its resolver per call instead,
 * and the app gets its Apple and Google credentials from the native plugin (`skipNativeAuth`).
 */
export const createFirebaseIdentity = (config: FirebaseWebConfig): FirebaseIdentity => {
  let ready: Promise<Loaded> | null = null;
  const load = async (): Promise<Loaded> => {
    const [{ getApp, getApps, initializeApp }, firebaseAuth, { Capacitor }] = await Promise.all([
      import("firebase/app"),
      import("firebase/auth"),
      import("@capacitor/core"),
    ]);
    const app = getApps().length > 0 ? getApp() : initializeApp(config);
    let auth: FirebaseAuth;
    try {
      auth = firebaseAuth.initializeAuth(app, {
        persistence: [
          firebaseAuth.indexedDBLocalPersistence,
          firebaseAuth.browserLocalPersistence,
          firebaseAuth.inMemoryPersistence,
        ],
      });
    } catch {
      // Already initialised (e.g. hot reload): reuse it.
      auth = firebaseAuth.getAuth(app);
    }
    return { auth, native: Capacitor.isNativePlatform() };
  };
  const loaded = (): Promise<Loaded> => {
    ready ??= load().catch((error: unknown) => {
      ready = null;
      throw error;
    });
    return ready;
  };
  /** The current Firebase user; an anonymous one is created when there is none. */
  const currentUser = async (auth: FirebaseAuth): Promise<User> => {
    const { signInAnonymously } = await import("firebase/auth");
    await auth.authStateReady();
    return auth.currentUser ?? (await signInAnonymously(auth)).user;
  };

  /** Apple or Google sheet of the native plugin, turned into a Firebase JS credential. */
  const nativeCredential = async (provider: SocialProvider): Promise<AuthCredential> => {
    const [firebaseAuth, { FirebaseAuthentication }] = await Promise.all([
      import("firebase/auth"),
      import("@capacitor-firebase/authentication"),
    ]);
    if (provider === "apple") {
      const { credential } = await FirebaseAuthentication.signInWithApple({ skipNativeAuth: true });
      if (!credential?.idToken) throw { code: "auth/missing-id-token" };
      return new firebaseAuth.OAuthProvider("apple.com").credential({
        idToken: credential.idToken,
        ...(credential.nonce ? { rawNonce: credential.nonce } : {}),
      });
    }
    const { credential } = await FirebaseAuthentication.signInWithGoogle({ skipNativeAuth: true });
    if (!credential?.idToken) throw { code: "auth/missing-id-token" };
    return firebaseAuth.GoogleAuthProvider.credential(credential.idToken);
  };

  /** The credential Firebase attached to a conflict error, else the one we presented. */
  const savedCredential = async (
    provider: SocialProvider,
    error: unknown,
    presented: AuthCredential | null,
  ): Promise<AuthCredential | null> => {
    const firebaseAuth = await import("firebase/auth");
    const fromError =
      provider === "apple"
        ? firebaseAuth.OAuthProvider.credentialFromError(error as never)
        : firebaseAuth.GoogleAuthProvider.credentialFromError(error as never);
    return fromError ?? presented;
  };

  const webProvider = async (provider: SocialProvider) => {
    const firebaseAuth = await import("firebase/auth");
    return provider === "apple"
      ? new firebaseAuth.OAuthProvider("apple.com")
      : new firebaseAuth.GoogleAuthProvider();
  };

  const guest: GuestIdentity = {
    async idToken(forceRefresh = false) {
      const signIn = async () => {
        const { auth } = await loaded();
        return (await currentUser(auth)).getIdToken(forceRefresh);
      };
      return withTimeout(signIn(), SIGN_IN_TIMEOUT_MS);
    },
  };

  const account: AccountLinker = {
    async link(provider): Promise<LinkOutcome> {
      const firebaseAuth = await import("firebase/auth");
      const { auth, native } = await withTimeout(loaded(), SIGN_IN_TIMEOUT_MS);
      const user = await withTimeout(currentUser(auth), SIGN_IN_TIMEOUT_MS);
      let presented: AuthCredential | null = null;
      try {
        if (native) {
          presented = await nativeCredential(provider);
          await withTimeout(firebaseAuth.linkWithCredential(user, presented), SIGN_IN_TIMEOUT_MS);
        } else {
          await firebaseAuth.linkWithPopup(
            user,
            await webProvider(provider),
            firebaseAuth.browserPopupRedirectResolver,
          );
        }
        return { status: "linked" };
      } catch (error) {
        if (isCancelled(error)) return { status: "cancelled" };
        if (errorCode(error) === "auth/provider-already-linked") return { status: "linked" };
        if (CONFLICT_CODES.has(errorCode(error))) {
          const saved = await savedCredential(provider, error, presented);
          if (saved !== null) {
            return {
              status: "conflict",
              switchToSaved: async () => {
                await withTimeout(
                  firebaseAuth.signInWithCredential(auth, saved),
                  SIGN_IN_TIMEOUT_MS,
                );
              },
            };
          }
        }
        throw error;
      }
    },
    async signIn(provider): Promise<SignInOutcome> {
      const firebaseAuth = await import("firebase/auth");
      const { auth, native } = await withTimeout(loaded(), SIGN_IN_TIMEOUT_MS);
      try {
        if (native) {
          const credential = await nativeCredential(provider);
          await withTimeout(
            firebaseAuth.signInWithCredential(auth, credential),
            SIGN_IN_TIMEOUT_MS,
          );
        } else {
          await firebaseAuth.signInWithPopup(
            auth,
            await webProvider(provider),
            firebaseAuth.browserPopupRedirectResolver,
          );
        }
        return { status: "signedIn" };
      } catch (error) {
        if (isCancelled(error)) return { status: "cancelled" };
        throw error;
      }
    },
    async currentProviders() {
      const { auth } = await withTimeout(loaded(), SIGN_IN_TIMEOUT_MS);
      await auth.authStateReady();
      return providersOf(auth.currentUser);
    },
    async currentEmails(): Promise<ProviderEmail[]> {
      const { auth } = await withTimeout(loaded(), SIGN_IN_TIMEOUT_MS);
      await auth.authStateReady();
      const user = auth.currentUser;
      if (user === null) return [];
      const found = PROVIDER_IDS.flatMap(([id, provider]) => {
        const email = user.providerData.find((info) => info.providerId === id)?.email?.trim();
        return email ? [{ provider, email }] : [];
      });
      // No email on the provider entries: `user.email` belongs to the first linked login.
      const [first] = providersOf(user);
      const fallback = user.email?.trim();
      return found.length === 0 && first !== undefined && fallback
        ? [{ provider: first, email: fallback }]
        : found;
    },
    async signOut() {
      const { auth, native } = await withTimeout(loaded(), SIGN_IN_TIMEOUT_MS);
      await withTimeout(auth.signOut(), SIGN_IN_TIMEOUT_MS);
      if (native) {
        // Also forgets the Google account the native sheet remembered; failing here is harmless.
        const { FirebaseAuthentication } = await import("@capacitor-firebase/authentication");
        await FirebaseAuthentication.signOut().catch(() => undefined);
      }
    },
  };
  return { guest, account };
};

/**
 * Development and E2E: an id token that only the dev server's exchange accepts. `storageKey` is
 * game specific (`arcade.<gameId>.online.fake-uid`), so two games on one origin never share a guest.
 */
export const createFakeGuest = (storageKey: string): GuestIdentity => ({
  async idToken() {
    let uid: string | null = null;
    try {
      uid = globalThis.localStorage?.getItem(storageKey) ?? null;
    } catch {
      uid = null;
    }
    if (uid === null) {
      uid = `guest-${Math.random().toString(36).slice(2, 10)}`;
      try {
        globalThis.localStorage?.setItem(storageKey, uid);
      } catch {
        // A private window keeps the guest for this page load only.
      }
    }
    return `e2e.${uid}`;
  },
});
