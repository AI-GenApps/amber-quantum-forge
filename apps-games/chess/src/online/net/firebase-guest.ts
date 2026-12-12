import type { FirebaseWebConfig } from "../config";
import type { GuestIdentity } from "./auth";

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

/**
 * Firebase anonymous sign-in. The SDK is loaded on first use so offline play never pays for it
 * (or touches the network). Firebase keeps the anonymous user in IndexedDB, so the same guest
 * comes back after a restart.
 *
 * `initializeAuth` with explicit persistence (rather than `getAuth`) matters inside the iOS app:
 * `getAuth` also wires the popup/redirect resolver, which never settles in a WKWebView served
 * from `capacitor://`, so sign-in hung forever. Guests never need popups or redirects.
 */
export const createFirebaseGuest = (config: FirebaseWebConfig): GuestIdentity => {
  let ready: Promise<import("firebase/auth").Auth> | null = null;
  const loadAuth = async () => {
    const [{ getApp, getApps, initializeApp }, firebaseAuth] = await Promise.all([
      import("firebase/app"),
      import("firebase/auth"),
    ]);
    const app = getApps().length > 0 ? getApp() : initializeApp(config);
    try {
      return firebaseAuth.initializeAuth(app, {
        persistence: [
          firebaseAuth.indexedDBLocalPersistence,
          firebaseAuth.browserLocalPersistence,
          firebaseAuth.inMemoryPersistence,
        ],
      });
    } catch {
      // Already initialised (e.g. hot reload): reuse it.
      return firebaseAuth.getAuth(app);
    }
  };
  return {
    async idToken() {
      const signIn = async () => {
        ready ??= loadAuth().catch((error: unknown) => {
          ready = null;
          throw error;
        });
        const auth = await ready;
        const { signInAnonymously } = await import("firebase/auth");
        await auth.authStateReady();
        const user = auth.currentUser ?? (await signInAnonymously(auth)).user;
        return user.getIdToken();
      };
      return withTimeout(signIn(), SIGN_IN_TIMEOUT_MS);
    },
  };
};

/** Development and E2E: an id token that only the dev server's exchange accepts. */
export const createFakeGuest = (storageKey = "chess.online.fake-uid"): GuestIdentity => ({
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
