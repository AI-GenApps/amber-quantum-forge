import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeGuest, createFirebaseIdentity } from "../src/firebase-identity";

const mocks = vi.hoisted(() => {
  const user = {
    getIdToken: vi.fn(async (_force?: boolean) => "id-token"),
    providerData: [] as Array<{ providerId: string; email?: string }>,
    email: null as string | null,
  };
  const auth = {
    currentUser: user as typeof user | null,
    authStateReady: vi.fn(async () => undefined),
    signOut: vi.fn(async () => undefined),
  };
  return {
    user,
    auth,
    native: { value: true },
    plugin: {
      signInWithApple: vi.fn(),
      signInWithGoogle: vi.fn(),
      signOut: vi.fn(async () => undefined),
    },
    linkWithCredential: vi.fn(),
    linkWithPopup: vi.fn(),
    signInWithCredential: vi.fn(),
    signInWithPopup: vi.fn(),
    appleCredential: vi.fn((init: unknown) => ({ kind: "apple", init })),
    googleCredential: vi.fn((token: string) => ({ kind: "google", token })),
    appleFromError: vi.fn(),
    googleFromError: vi.fn(),
    initializeAuth: vi.fn(),
    getAuth: vi.fn(),
    signInAnonymously: vi.fn(),
  };
});

vi.mock("firebase/app", () => ({
  getApps: () => [],
  getApp: () => ({}),
  initializeApp: () => ({}),
}));
vi.mock("firebase/auth", () => ({
  initializeAuth: (...args: unknown[]) => {
    mocks.initializeAuth(...args);
    return mocks.auth;
  },
  getAuth: (...args: unknown[]) => {
    mocks.getAuth(...args);
    return mocks.auth;
  },
  indexedDBLocalPersistence: {},
  browserLocalPersistence: {},
  inMemoryPersistence: {},
  browserPopupRedirectResolver: { resolver: true },
  signInAnonymously: (...args: unknown[]) => mocks.signInAnonymously(...args),
  linkWithCredential: mocks.linkWithCredential,
  linkWithPopup: mocks.linkWithPopup,
  signInWithCredential: mocks.signInWithCredential,
  signInWithPopup: mocks.signInWithPopup,
  OAuthProvider: class {
    constructor(readonly providerId: string) {}
    credential = mocks.appleCredential;
    static credentialFromError = mocks.appleFromError;
  },
  GoogleAuthProvider: Object.assign(function GoogleAuthProvider() {}, {
    credential: mocks.googleCredential,
    credentialFromError: mocks.googleFromError,
  }),
}));
vi.mock("@capacitor/core", () => ({
  Capacitor: { isNativePlatform: () => mocks.native.value },
}));
vi.mock("@capacitor-firebase/authentication", () => ({ FirebaseAuthentication: mocks.plugin }));

const config = { apiKey: "k", authDomain: "d", projectId: "p", appId: "a" };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.native.value = true;
  mocks.auth.currentUser = mocks.user;
  mocks.user.providerData = [];
  mocks.user.email = null;
  mocks.linkWithCredential.mockResolvedValue({});
  mocks.signInWithCredential.mockResolvedValue({});
});

describe("firebase identity: guest", () => {
  it("returns the ID token of the current user, refreshed when asked", async () => {
    const { guest } = createFirebaseIdentity(config);
    expect(await guest.idToken()).toBe("id-token");
    expect(mocks.user.getIdToken).toHaveBeenLastCalledWith(false);
    await guest.idToken(true);
    expect(mocks.user.getIdToken).toHaveBeenLastCalledWith(true);
  });

  it("gives up after 15 seconds with auth/timeout", async () => {
    vi.useFakeTimers();
    try {
      mocks.auth.authStateReady.mockImplementationOnce(() => new Promise(() => undefined));
      const { guest } = createFirebaseIdentity(config);
      const result = guest.idToken().catch((error: unknown) => error);
      await vi.advanceTimersByTimeAsync(15_000);
      expect(await result).toEqual({ code: "auth/timeout" });
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("firebase identity: native link", () => {
  it("turns the Apple result into a credential with the raw nonce and links it", async () => {
    mocks.plugin.signInWithApple.mockResolvedValue({
      credential: { idToken: "apple-jwt", nonce: "raw" },
    });
    const { account } = createFirebaseIdentity(config);
    expect(await account.link("apple")).toEqual({ status: "linked" });
    expect(mocks.plugin.signInWithApple).toHaveBeenCalledWith({ skipNativeAuth: true });
    expect(mocks.appleCredential).toHaveBeenCalledWith({ idToken: "apple-jwt", rawNonce: "raw" });
    expect(mocks.linkWithCredential).toHaveBeenCalledWith(mocks.user, {
      kind: "apple",
      init: { idToken: "apple-jwt", rawNonce: "raw" },
    });
  });

  it("links a Google ID token", async () => {
    mocks.plugin.signInWithGoogle.mockResolvedValue({ credential: { idToken: "g-jwt" } });
    const { account } = createFirebaseIdentity(config);
    expect(await account.link("google")).toEqual({ status: "linked" });
    expect(mocks.googleCredential).toHaveBeenCalledWith("g-jwt");
  });

  it("reports a closed sheet as cancelled", async () => {
    mocks.plugin.signInWithGoogle.mockRejectedValue({
      message: "The user canceled the sign-in flow.",
    });
    const { account } = createFirebaseIdentity(config);
    expect(await account.link("google")).toEqual({ status: "cancelled" });
    expect(mocks.linkWithCredential).not.toHaveBeenCalled();
  });

  it("surfaces a credential that already has a profile and switches with it", async () => {
    mocks.plugin.signInWithGoogle.mockResolvedValue({ credential: { idToken: "g-jwt" } });
    mocks.linkWithCredential.mockRejectedValue({ code: "auth/credential-already-in-use" });
    mocks.googleFromError.mockReturnValue({ kind: "google", token: "from-error" });
    const { account } = createFirebaseIdentity(config);
    const outcome = await account.link("google");
    if (outcome.status !== "conflict")
      throw new Error(`expected a conflict, got ${outcome.status}`);
    expect(mocks.signInWithCredential).not.toHaveBeenCalled();
    await outcome.switchToSaved();
    expect(mocks.signInWithCredential).toHaveBeenCalledWith(mocks.auth, {
      kind: "google",
      token: "from-error",
    });
  });

  it("falls back to the presented credential when the error carries none", async () => {
    mocks.plugin.signInWithApple.mockResolvedValue({ credential: { idToken: "a", nonce: "n" } });
    mocks.linkWithCredential.mockRejectedValue({ code: "auth/email-already-in-use" });
    mocks.appleFromError.mockReturnValue(null);
    const { account } = createFirebaseIdentity(config);
    const outcome = await account.link("apple");
    if (outcome.status !== "conflict") throw new Error("expected a conflict");
    await outcome.switchToSaved();
    expect(mocks.signInWithCredential).toHaveBeenCalledWith(mocks.auth, {
      kind: "apple",
      init: { idToken: "a", rawNonce: "n" },
    });
  });

  it("treats an already linked provider as linked and rethrows other errors", async () => {
    mocks.plugin.signInWithGoogle.mockResolvedValue({ credential: { idToken: "g" } });
    const { account } = createFirebaseIdentity(config);
    mocks.linkWithCredential.mockRejectedValueOnce({ code: "auth/provider-already-linked" });
    expect(await account.link("google")).toEqual({ status: "linked" });
    mocks.linkWithCredential.mockRejectedValueOnce({ code: "auth/network-request-failed" });
    await expect(account.link("google")).rejects.toEqual({ code: "auth/network-request-failed" });
  });

  it("fails with a code when the native sheet returns no ID token", async () => {
    mocks.plugin.signInWithApple.mockResolvedValue({ credential: null });
    const { account } = createFirebaseIdentity(config);
    await expect(account.link("apple")).rejects.toEqual({ code: "auth/missing-id-token" });
  });
});

describe("firebase identity: sign in, sign out, provider", () => {
  it("signs in with the native credential", async () => {
    mocks.plugin.signInWithGoogle.mockResolvedValue({ credential: { idToken: "g" } });
    const { account } = createFirebaseIdentity(config);
    expect(await account.signIn("google")).toEqual({ status: "signedIn" });
    expect(mocks.signInWithCredential).toHaveBeenCalledWith(mocks.auth, {
      kind: "google",
      token: "g",
    });
  });

  it("signs out of Firebase and the native Google session", async () => {
    const { account } = createFirebaseIdentity(config);
    await account.signOut();
    expect(mocks.auth.signOut).toHaveBeenCalledTimes(1);
    expect(mocks.plugin.signOut).toHaveBeenCalledTimes(1);
  });

  it("reads the linked providers from the Firebase user, in the order they were linked", async () => {
    const { account } = createFirebaseIdentity(config);
    expect(await account.currentProviders()).toEqual([]);
    mocks.user.providerData = [{ providerId: "apple.com" }];
    expect(await account.currentProviders()).toEqual(["apple"]);
    mocks.user.providerData = [
      { providerId: "password" },
      { providerId: "google.com" },
      { providerId: "apple.com" },
    ];
    expect(await account.currentProviders()).toEqual(["google", "apple"]);
  });

  it("reads one email per linked login, falling back to the user's email", async () => {
    const { account } = createFirebaseIdentity(config);
    expect(await account.currentEmails()).toEqual([]);
    mocks.user.providerData = [
      { providerId: "google.com", email: " ann@gmail.com " },
      { providerId: "apple.com", email: "x1@privaterelay.appleid.com" },
    ];
    expect(await account.currentEmails()).toEqual([
      { provider: "apple", email: "x1@privaterelay.appleid.com" },
      { provider: "google", email: "ann@gmail.com" },
    ]);
    mocks.user.providerData = [{ providerId: "apple.com" }];
    mocks.user.email = "fallback@example.com";
    expect(await account.currentEmails()).toEqual([
      { provider: "apple", email: "fallback@example.com" },
    ]);
  });
});

describe("firebase identity: adding the other login to a saved profile", () => {
  it("links the native credential to the signed-in user, whoever it is", async () => {
    mocks.user.providerData = [{ providerId: "google.com" }];
    mocks.plugin.signInWithApple.mockResolvedValue({ credential: { idToken: "a", nonce: "n" } });
    const { account } = createFirebaseIdentity(config);
    expect(await account.link("apple")).toEqual({ status: "linked" });
    expect(mocks.linkWithCredential).toHaveBeenCalledWith(mocks.user, expect.anything());
  });

  it("reports a login that belongs to another profile as a conflict", async () => {
    mocks.user.providerData = [{ providerId: "google.com" }];
    mocks.plugin.signInWithApple.mockResolvedValue({ credential: { idToken: "a" } });
    mocks.linkWithCredential.mockRejectedValue({ code: "auth/credential-already-in-use" });
    const { account } = createFirebaseIdentity(config);
    expect((await account.link("apple")).status).toBe("conflict");
  });
});

describe("firebase identity: web", () => {
  it("links with the popup, passing the resolver per call", async () => {
    mocks.native.value = false;
    mocks.linkWithPopup.mockResolvedValue({});
    const { account } = createFirebaseIdentity(config);
    expect(await account.link("apple")).toEqual({ status: "linked" });
    expect(mocks.linkWithPopup).toHaveBeenCalledWith(
      mocks.user,
      expect.objectContaining({ providerId: "apple.com" }),
      { resolver: true },
    );
    expect(mocks.plugin.signInWithApple).not.toHaveBeenCalled();
  });

  it("reports a closed popup as cancelled", async () => {
    mocks.native.value = false;
    mocks.linkWithPopup.mockRejectedValue({ code: "auth/popup-closed-by-user" });
    const { account } = createFirebaseIdentity(config);
    expect(await account.link("google")).toEqual({ status: "cancelled" });
  });
});

describe("firebase identity: guest creation and configuration", () => {
  it("initialises auth with explicit persistence (never getAuth, which hangs in a WKWebView)", async () => {
    const { guest } = createFirebaseIdentity(config);
    await guest.idToken();
    expect(mocks.initializeAuth).toHaveBeenCalledTimes(1);
    expect(mocks.initializeAuth.mock.calls[0]?.[1]).toHaveProperty("persistence");
    expect(mocks.getAuth).not.toHaveBeenCalled();
  });

  it("creates an anonymous guest when nobody is signed in", async () => {
    mocks.auth.currentUser = null;
    mocks.signInAnonymously.mockResolvedValue({ user: mocks.user });
    const { guest } = createFirebaseIdentity(config);
    expect(await guest.idToken()).toBe("id-token");
    expect(mocks.signInAnonymously).toHaveBeenCalledWith(mocks.auth);
  });

  it("does not create a second guest when the stored one is back", async () => {
    const { guest } = createFirebaseIdentity(config);
    await guest.idToken();
    expect(mocks.signInAnonymously).not.toHaveBeenCalled();
  });

  it("links the credential to the current guest user so the uid stays", async () => {
    mocks.plugin.signInWithGoogle.mockResolvedValue({ credential: { idToken: "g-jwt" } });
    const { account } = createFirebaseIdentity(config);
    await account.link("google");
    expect(mocks.linkWithCredential.mock.calls[0]?.[0]).toBe(mocks.user);
    expect(mocks.signInWithCredential).not.toHaveBeenCalled();
  });
});

describe("createFakeGuest", () => {
  it("keeps one e2e uid per game key", async () => {
    const a = createFakeGuest("arcade.a.online.fake-uid");
    const b = createFakeGuest("arcade.b.online.fake-uid");
    const first = await a.idToken();
    expect(first).toMatch(/^e2e\.guest-/);
    expect(await a.idToken()).toBe(first);
    expect(await b.idToken()).not.toBe(first);
  });
});
