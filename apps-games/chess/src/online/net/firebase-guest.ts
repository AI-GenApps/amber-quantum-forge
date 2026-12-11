import type { FirebaseWebConfig } from "../config";
import type { GuestIdentity } from "./auth";

/**
 * Firebase anonymous sign-in. The SDK is loaded on first use so offline play never pays for it
 * (or touches the network). Firebase keeps the anonymous user in IndexedDB, so the same guest
 * comes back after a restart.
 */
export const createFirebaseGuest = (config: FirebaseWebConfig): GuestIdentity => ({
  async idToken() {
    const [{ getApp, getApps, initializeApp }, { getAuth, signInAnonymously }] = await Promise.all([
      import("firebase/app"),
      import("firebase/auth"),
    ]);
    const app = getApps().length > 0 ? getApp() : initializeApp(config);
    const auth = getAuth(app);
    await auth.authStateReady();
    const user = auth.currentUser ?? (await signInAnonymously(auth)).user;
    return user.getIdToken();
  },
});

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
