import { describe, expect, it } from "vitest";
import { onlineKeys } from "../src/keys";
import { GAME, jwt, makeOnline, paths } from "./helpers";

const keys = onlineKeys(GAME);

describe("account: guest and linking", () => {
  it("starts as a guest: profile loaded, kind guest, no logins", async () => {
    const { online, server } = makeOnline();
    await online.start();
    expect(online.profile.get().status).toBe("ready");
    expect(online.account.state.get()).toMatchObject({
      kind: "guest",
      providers: [],
      phase: "idle",
    });
    expect(server.callsTo("GET", paths.profile)).toHaveLength(1);
  });

  it("links Apple to the same uid, exchanges a fresh token and stores the kind", async () => {
    const { online, server, firebase, storage } = makeOnline();
    await online.start();
    const uid = online.auth.uid();
    await online.account.save("apple");
    expect(firebase.state.linkCalls).toEqual(["apple"]);
    expect(online.auth.uid()).toBe(uid);
    expect(server.callsTo("POST", "/api/auth/exchange")).toHaveLength(2);
    expect(online.account.state.get()).toMatchObject({
      kind: "apple",
      providers: ["apple"],
      phase: "idle",
    });
    expect(storage.entries.get(keys.accountKind)).toBe("apple");
    expect(JSON.parse(storage.entries.get(keys.accountProviders) ?? "[]")).toEqual(["apple"]);
  });

  it("adds the second login to a saved profile and keeps both, first one first", async () => {
    const { online, firebase } = makeOnline();
    await online.start();
    firebase.state.emails = [
      { provider: "apple", email: "a@privaterelay.appleid.com" },
      { provider: "google", email: "me@gmail.com" },
    ];
    await online.account.save("apple");
    await online.account.addLogin("google");
    expect(online.account.state.get()).toMatchObject({
      kind: "apple",
      providers: ["apple", "google"],
    });
    expect(online.account.state.get().emails).toHaveLength(2);
    expect(online.profile.get().profile?.linkedProviders).toEqual(["apple", "google"]);
  });

  it("a login that belongs to another profile ends in taken, never a merge or a switch", async () => {
    const { online, firebase } = makeOnline();
    await online.start();
    await online.account.save("apple");
    firebase.state.linkResult = {
      status: "throw",
      error: { code: "auth/credential-already-in-use" },
    };
    await online.account.addLogin("google");
    expect(online.account.state.get().phase).toBe("taken");
    expect(online.auth.uid()).toBe("guest-1");
    online.account.dismissTaken();
    expect(online.account.state.get().phase).toBe("idle");
  });

  it("a conflict offers the saved profile; switching changes the uid, keeping the guest does not", async () => {
    const { online, firebase, server } = makeOnline();
    await online.start();
    server.player("saved-1").providers.push("google");
    const switchToSaved = async () => {
      firebase.state.current = "saved-1";
    };
    firebase.state.linkResult = { status: "conflict", switchToSaved };
    await online.account.save("google");
    expect(online.account.state.get()).toMatchObject({ phase: "conflict", provider: "google" });
    online.account.keepGuest();
    expect(online.account.state.get().phase).toBe("idle");
    expect(online.auth.uid()).toBe("guest-1");

    firebase.state.linkResult = { status: "conflict", switchToSaved };
    await online.account.save("google");
    await online.account.switchToSaved();
    expect(online.auth.uid()).toBe("saved-1");
    expect(online.account.state.get()).toMatchObject({ kind: "google", phase: "idle" });
    expect(await online.auth.token()).toBe(jwt("saved-1"));
  });

  it("a fresh install signs in to a saved profile", async () => {
    const { online } = makeOnline();
    await online.start();
    await online.account.signIn("apple");
    expect(online.auth.uid()).toBe("saved-1");
    expect(online.account.state.get().kind).toBe("apple");
  });

  it("a closed sheet is not an error and changes nothing", async () => {
    const { online, firebase, server } = makeOnline();
    await online.start();
    const exchanges = server.callsTo("POST", "/api/auth/exchange").length;
    firebase.state.linkResult = { status: "cancelled" };
    await online.account.save("apple");
    expect(online.account.state.get()).toMatchObject({ phase: "idle", kind: "guest" });
    firebase.state.signInResult = { status: "cancelled" };
    await online.account.signIn("apple");
    expect(online.account.state.get().phase).toBe("idle");
    expect(server.callsTo("POST", "/api/auth/exchange")).toHaveLength(exchanges);
  });

  it("a failure shows its code and can be dismissed; the guest stays", async () => {
    const { online, firebase } = makeOnline();
    await online.start();
    firebase.state.linkResult = { status: "throw", error: { code: "auth/network-request-failed" } };
    await online.account.save("google");
    expect(online.account.state.get()).toMatchObject({
      phase: "failed",
      errorCode: "auth/network-request-failed",
    });
    online.account.dismissError();
    expect(online.account.state.get().phase).toBe("idle");
    expect(online.account.state.get().kind).toBe("guest");
  });

  it("falls back to Firebase's own list when the server still says guest after linking", async () => {
    const { online, firebase, server } = makeOnline();
    await online.start();
    // The link worked in Firebase, but the server profile has not caught up yet.
    firebase.linker.link = async () => ({ status: "linked" });
    firebase.linker.currentProviders = async () => ["google"];
    await online.account.save("google");
    expect(server.player("guest-1").providers).toEqual([]);
    expect(online.account.state.get()).toMatchObject({ kind: "google", providers: ["google"] });
  });

  it("hydrates the stored kind without touching the network", async () => {
    const first = makeOnline();
    await first.online.start();
    await first.online.account.save("google");
    const calls = first.fetchSpy.mock.calls.length;
    const { createArcadeOnline } = await import("../src/online");
    const second = createArcadeOnline({
      gameId: GAME,
      config: { apiBase: "https://api.test", firebase: null, fakeAuth: false },
      storage: first.storage,
      fetch: first.fetchSpy,
      now: first.now,
      save: first.adapter,
    });
    // Not configured here, but the stored account is still readable for an offline Settings page.
    await second.account.hydrate();
    expect(second.account.state.get()).toMatchObject({ kind: "google", providers: ["google"] });
    expect(first.fetchSpy.mock.calls.length).toBe(calls);
  });

  it("cannot sign in without a linker (fake auth)", async () => {
    const { online } = makeOnline({ withLinker: false });
    expect(online.account.canSignIn).toBe(false);
    await online.account.save("apple");
    expect(online.account.state.get()).toMatchObject({
      phase: "failed",
      errorCode: "sign_in_unavailable",
    });
  });
});

describe("account: sign out and deletion", () => {
  it("signs out: drops the API session, the stored account and the online state, keeps the local save", async () => {
    const m = makeOnline({ local: { version: 1, games: 7 } });
    await m.online.start();
    await m.online.account.save("apple");
    expect(m.storage.entries.has(keys.syncMeta)).toBe(true);
    m.server.offline = true;
    expect(await m.online.daily.submit("2026-12-13", "AAA")).toEqual({ status: "queued" });
    m.server.offline = false;
    expect(m.storage.entries.has(keys.dailyQueue)).toBe(true);
    await m.online.account.signOut();
    expect(m.online.auth.uid()).toBeNull();
    expect(m.online.account.state.get()).toMatchObject({
      kind: null,
      providers: [],
      phase: "idle",
    });
    expect(m.online.profile.get().status).toBe("idle");
    expect(m.firebase.state.signedOut).toBe(1);
    for (const key of [
      keys.session,
      keys.accountKind,
      keys.accountProviders,
      keys.syncMeta,
      keys.dailyQueue,
    ]) {
      expect(m.storage.entries.has(key)).toBe(false);
    }
    expect(m.box.save.games).toBe(7);
    expect(m.wiped.count).toBe(0);
  });

  it("deletes the account: DELETE with the bearer token, state cleared, offline progress kept", async () => {
    const m = makeOnline({ local: { version: 1, games: 7 } });
    await m.online.start();
    await m.online.account.save("google");
    expect(m.server.players.has("guest-1")).toBe(true);
    await m.online.account.deleteAccount();
    const [call] = m.server.callsTo("DELETE", paths.account);
    expect(call?.auth).toBe(`Bearer ${jwt("guest-1")}`);
    expect(m.server.players.has("guest-1")).toBe(false);
    expect(m.online.auth.uid()).toBeNull();
    expect(m.online.account.state.get()).toMatchObject({ kind: null, phase: "idle" });
    expect(m.storage.entries.has(keys.session)).toBe(false);
    expect(m.storage.entries.has(keys.syncMeta)).toBe(false);
    expect(m.box.save.games).toBe(7);
    expect(m.wiped.count).toBe(0);
  });

  it("wipes the local progress only when the player chose to", async () => {
    const m = makeOnline({ local: { version: 1, games: 7 } });
    await m.online.start();
    await m.online.account.deleteAccount({ wipeLocal: true });
    expect(m.wiped.count).toBe(1);
    expect(m.box.save.games).toBe(0);
  });

  it("keeps everything and shows the code when the deletion fails", async () => {
    const m = makeOnline({ local: { version: 1, games: 7 } });
    await m.online.start();
    await m.online.account.save("apple");
    m.server.offline = true;
    await m.online.account.deleteAccount();
    expect(m.online.account.state.get()).toMatchObject({
      phase: "failed",
      errorCode: "network_error",
    });
    expect(m.online.account.state.get().kind).toBe("apple");
    expect(m.storage.entries.has(keys.session)).toBe(true);
    expect(m.server.players.has("guest-1")).toBe(true);
  });

  it("finishes signing out when the profile is already gone (404)", async () => {
    const m = makeOnline();
    await m.online.start();
    const original = m.fetchSpy.getMockImplementation();
    m.fetchSpy.mockImplementation(async (url, init) =>
      init?.method === "DELETE"
        ? new Response(JSON.stringify({ error: { code: "not_found", message: "gone" } }), {
            status: 404,
          })
        : (original as NonNullable<typeof original>)(url, init),
    );
    await m.online.account.deleteAccount();
    expect(m.online.account.state.get()).toMatchObject({ phase: "idle", kind: null });
    expect(m.online.auth.uid()).toBeNull();
  });
});
