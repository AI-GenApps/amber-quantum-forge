import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  native: false,
  user: null as null | {
    uid: string;
    providerData: Array<{ providerId: string; email?: string }>;
    email?: string;
    getIdToken: (force?: boolean) => Promise<string>;
  },
  calls: [] as string[],
  linkError: null as unknown,
}));

const makeUser = (uid: string) => ({
  uid,
  providerData: [] as Array<{ providerId: string; email?: string }>,
  getIdToken: async (force?: boolean) => `id-${uid}${force ? "-fresh" : ""}`,
});

vi.mock("firebase/app", () => ({
  getApps: () => [],
  getApp: () => ({}),
  initializeApp: () => ({}),
}));

vi.mock("@capacitor/core", () => ({
  Capacitor: { isNativePlatform: () => state.native },
}));

vi.mock("@capacitor-firebase/authentication", () => ({
  FirebaseAuthentication: {
    signInWithApple: async () => ({ credential: { idToken: "apple-token", nonce: "n" } }),
    signInWithGoogle: async () => ({ credential: { idToken: "google-token" } }),
    signOut: async () => {
      state.calls.push("native-signOut");
    },
  },
}));

vi.mock("firebase/auth", () => {
  class OAuthProvider {
    constructor(readonly providerId: string) {}
    credential(init: unknown) {
      return { kind: "oauth", init };
    }
    static credentialFromError(error: { saved?: unknown }) {
      return error.saved ?? null;
    }
  }
  const GoogleAuthProvider = Object.assign(function GoogleAuthProvider() {}, {
    credential: (token: string) => ({ kind: "google", token }),
    credentialFromError: (error: { saved?: unknown }) => error.saved ?? null,
  });
  const auth = {
    authStateReady: async () => undefined,
    get currentUser() {
      return state.user;
    },
    signOut: async () => {
      state.calls.push("auth-signOut");
      state.user = null;
    },
  };
  return {
    OAuthProvider,
    GoogleAuthProvider,
    indexedDBLocalPersistence: {},
    browserLocalPersistence: {},
    inMemoryPersistence: {},
    browserPopupRedirectResolver: {},
    initializeAuth: () => auth,
    getAuth: () => auth,
    signInAnonymously: async () => {
      state.calls.push("anonymous");
      state.user = makeUser("guest-uid");
      return { user: state.user };
    },
    linkWithPopup: async (user: { uid: string; providerData: Array<{ providerId: string }> }) => {
      state.calls.push("linkWithPopup");
      if (state.linkError) throw state.linkError;
      user.providerData.push({ providerId: "google.com" });
    },
    linkWithCredential: async (
      user: { uid: string; providerData: Array<{ providerId: string }> },
      credential: { kind: string },
    ) => {
      state.calls.push(`linkWithCredential:${credential.kind}`);
      if (state.linkError) throw state.linkError;
      user.providerData.push({
        providerId: credential.kind === "google" ? "google.com" : "apple.com",
      });
    },
    signInWithCredential: async (_auth: unknown, credential: { kind: string }) => {
      state.calls.push(`signInWithCredential:${credential.kind}`);
      state.user = makeUser("saved-uid");
    },
    signInWithPopup: async () => {
      state.calls.push("signInWithPopup");
      state.user = makeUser("saved-uid");
    },
  };
});

import { createFirebaseIdentity } from "../../src/online/net/firebase-identity";

const CONFIG = { apiKey: "k", authDomain: "d", projectId: "p", appId: "a" };

beforeEach(() => {
  state.native = false;
  state.user = null;
  state.calls = [];
  state.linkError = null;
});

describe("firebase identity", () => {
  it("creates one anonymous guest and reuses it", async () => {
    const { guest } = createFirebaseIdentity(CONFIG);
    expect(await guest.idToken()).toBe("id-guest-uid");
    expect(await guest.idToken(true)).toBe("id-guest-uid-fresh");
    expect(state.calls.filter((call) => call === "anonymous")).toHaveLength(1);
  });

  it("links on the web with a popup, on the current user (same uid)", async () => {
    const { guest, account } = createFirebaseIdentity(CONFIG);
    await guest.idToken();
    expect(await account.link("google")).toEqual({ status: "linked" });
    expect(state.calls).toContain("linkWithPopup");
    expect(state.user?.uid).toBe("guest-uid");
    expect(await account.currentProviders()).toEqual(["google"]);
  });

  it("links on a device with the native credential, never signing in again", async () => {
    state.native = true;
    const { guest, account } = createFirebaseIdentity(CONFIG);
    await guest.idToken();
    expect(await account.link("apple")).toEqual({ status: "linked" });
    expect(state.calls).toContain("linkWithCredential:oauth");
    expect(state.calls).not.toContain("signInWithCredential:oauth");
    expect(state.user?.uid).toBe("guest-uid");
    expect(await account.currentProviders()).toEqual(["apple"]);
  });

  it("reports a cancelled sheet and an already linked provider as quiet outcomes", async () => {
    const { guest, account } = createFirebaseIdentity(CONFIG);
    await guest.idToken();
    state.linkError = { code: "auth/popup-closed-by-user" };
    expect(await account.link("google")).toEqual({ status: "cancelled" });
    state.linkError = { code: "auth/provider-already-linked" };
    expect(await account.link("google")).toEqual({ status: "linked" });
    state.native = true;
    state.linkError = { message: "The user canceled the sign-in flow." };
    expect(await account.link("google")).toEqual({ status: "cancelled" });
  });

  it("turns a credential that belongs to another account into a switch offer", async () => {
    state.native = true;
    const { guest, account } = createFirebaseIdentity(CONFIG);
    await guest.idToken();
    state.linkError = { code: "auth/credential-already-in-use" };
    const outcome = await account.link("google");
    expect(outcome.status).toBe("conflict");
    if (outcome.status !== "conflict") return;
    expect(state.user?.uid).toBe("guest-uid");
    await outcome.switchToSaved();
    expect(state.user?.uid).toBe("saved-uid");
  });

  it("rethrows real failures so the screen can show a code", async () => {
    const { guest, account } = createFirebaseIdentity(CONFIG);
    await guest.idToken();
    state.linkError = { code: "auth/network-request-failed" };
    await expect(account.link("google")).rejects.toMatchObject({
      code: "auth/network-request-failed",
    });
  });

  it("signs out of Firebase and, on a device, of the native sheet too", async () => {
    state.native = true;
    const { guest, account } = createFirebaseIdentity(CONFIG);
    await guest.idToken();
    await account.signOut();
    expect(state.calls).toEqual(expect.arrayContaining(["auth-signOut", "native-signOut"]));
    expect(state.user).toBeNull();
  });
});
