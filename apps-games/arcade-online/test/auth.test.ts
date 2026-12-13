import { createMemoryAdapter } from "@web-games/kit";
import { describe, expect, it, vi } from "vitest";
import { createAuth, jwtSubject } from "../src/auth";
import { ApiError, createHttp } from "../src/http";
import { onlineKeys } from "../src/keys";
import { BASE, FakeServer, GAME, json, jwt } from "./helpers";

const keys = onlineKeys(GAME);

const make = (server = new FakeServer()) => {
  const storage = createMemoryAdapter();
  const clock = { now: 0 };
  let uid = "guest-1";
  const idToken = vi.fn(async () => `firebase:${uid}`);
  const fetchFn = vi.fn(server.fetch);
  const auth = createAuth({
    base: BASE,
    fetch: fetchFn,
    identity: { idToken },
    storage,
    now: () => clock.now,
    sessionKey: keys.session,
  });
  return { auth, server, storage, clock, idToken, fetchFn, setUid: (next: string) => (uid = next) };
};

describe("jwtSubject", () => {
  it("reads the sub claim and nothing else", () => {
    expect(jwtSubject(jwt("u1"))).toBe("u1");
    expect(jwtSubject("garbage")).toBeNull();
    expect(jwtSubject("a.%%%.c")).toBeNull();
  });
});

describe("createAuth", () => {
  it("signs the guest in once and reuses the stored session", async () => {
    const { auth, idToken, storage, server } = make();
    expect(await auth.token()).toBe(jwt("guest-1"));
    expect(await auth.token()).toBe(jwt("guest-1"));
    expect(idToken).toHaveBeenCalledTimes(1);
    expect(server.callsTo("POST", "/api/auth/exchange")).toHaveLength(1);
    expect(auth.uid()).toBe("guest-1");
    expect(storage.entries.has(keys.session)).toBe(true);
  });

  it("shares one sign-in between concurrent callers", async () => {
    const { auth, idToken } = make();
    await Promise.all([auth.token(), auth.token(), auth.token()]);
    expect(idToken).toHaveBeenCalledTimes(1);
  });

  it("refreshes shortly before expiry and falls back to a new guest sign-in when refused", async () => {
    const { auth, clock, server, idToken } = make();
    await auth.token();
    clock.now += 3600_000 - 60_000;
    await auth.token();
    expect(server.callsTo("POST", "/api/auth/refresh")).toHaveLength(1);
    // The refresh token is refused: exchange again with a fresh Firebase token.
    const wrapped = make();
    await wrapped.auth.token();
    wrapped.storage.entries.set(
      keys.session,
      JSON.stringify({
        accessToken: jwt("guest-1"),
        refreshToken: "revoked",
        expiresAtMs: 0,
        uid: "guest-1",
      }),
    );
    const again = createAuth({
      base: BASE,
      fetch: wrapped.server.fetch,
      identity: { idToken: wrapped.idToken },
      storage: wrapped.storage,
      now: () => 10,
      sessionKey: keys.session,
    });
    expect(await again.token()).toBe(jwt("guest-1"));
    expect(wrapped.idToken).toHaveBeenCalledTimes(2);
    expect(idToken).toHaveBeenCalledTimes(1);
  });

  it("keeps a still-valid token while offline during a refresh", async () => {
    const { auth, clock, server } = make();
    const token = await auth.token();
    clock.now += 3600_000 - 60_000;
    server.offline = true;
    expect(await auth.token()).toBe(token);
  });

  it("reexchange swaps the session for the linked user's token and keeps the uid claim", async () => {
    const { auth, setUid, idToken } = make();
    await auth.token();
    await auth.reexchange();
    expect(idToken).toHaveBeenLastCalledWith(true);
    expect(auth.uid()).toBe("guest-1");
    setUid("saved-9");
    await auth.reexchange();
    expect(auth.uid()).toBe("saved-9");
    expect(await auth.token()).toBe(jwt("saved-9"));
  });

  it("keeps the old session when a reexchange fails", async () => {
    const { auth, server } = make();
    const token = await auth.token();
    server.offline = true;
    await expect(auth.reexchange()).rejects.toMatchObject({ code: "network_error" });
    server.offline = false;
    expect(await auth.token()).toBe(token);
  });

  it("reports a guest that cannot sign in as an ApiError, never a raw rejection", async () => {
    const storage = createMemoryAdapter();
    const auth = createAuth({
      base: BASE,
      fetch: new FakeServer().fetch,
      identity: { idToken: () => Promise.reject({ code: "auth/network-request-failed" }) },
      storage,
      now: () => 0,
      sessionKey: keys.session,
    });
    const error = (await auth.token().catch((e: unknown) => e)) as ApiError;
    expect(error).toBeInstanceOf(ApiError);
    expect(error.code).toBe("guest_sign_in_failed");
    expect(error.message).toBe("auth/network-request-failed");
  });

  it("signOut forgets the session on the device", async () => {
    const { auth, storage } = make();
    await auth.token();
    await auth.signOut();
    expect(auth.uid()).toBeNull();
    expect(storage.entries.has(keys.session)).toBe(false);
  });
});

describe("createHttp", () => {
  it("retries once after a 401 when the session renews", async () => {
    const { auth, server } = make();
    let first = true;
    const original = server.fetch;
    const flaky = createHttp({
      base: BASE,
      fetch: async (url, init) => {
        if (first && url.includes("/profile")) {
          first = false;
          return json(401, { error: { code: "unauthorized", message: "expired" } });
        }
        return original(url, init);
      },
      token: () => auth.token(),
      onUnauthorized: () => auth.renew(),
    });
    const answer = await flaky.request<{ profile: { uid: string } }>(
      "GET",
      `/api/games/arcade/${GAME}/profile`,
    );
    expect(answer.profile.uid).toBe("guest-1");
    // 401 first, then the retry with the renewed session.
    expect(first).toBe(false);
  });

  it("turns a failed fetch into a status 0 error and an error body into code and message", async () => {
    const http = createHttp({
      base: BASE,
      fetch: async (url) => {
        if (url.endsWith("/boom")) throw new TypeError("offline");
        return json(422, { error: { code: "invalid_replay", message: "no" } });
      },
      token: async () => null,
    });
    const net = (await http
      .request("GET", "/boom", undefined, false)
      .catch((e: unknown) => e)) as ApiError;
    expect(net).toMatchObject({ status: 0, code: "network_error" });
    expect(net.isTransient).toBe(true);
    const bad = (await http
      .request("GET", "/x", undefined, false)
      .catch((e: unknown) => e)) as ApiError;
    expect(bad).toMatchObject({ status: 422, code: "invalid_replay", message: "no" });
    expect(bad.isTransient).toBe(false);
  });
});
