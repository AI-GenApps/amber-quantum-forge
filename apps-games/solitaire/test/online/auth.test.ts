import { createMemoryAdapter } from "@web-games/kit";
import { describe, expect, it } from "vitest";
import { createAuth, jwtSubject, SESSION_KEY } from "../../src/online/net/auth";
import { ApiError, createHttp } from "../../src/online/net/http";
import { MockBackend, MockIdentity, NOW } from "./backend";

const setup = () => {
  const backend = new MockBackend();
  const identity = new MockIdentity(backend, "uid-1");
  const storage = createMemoryAdapter();
  let clock = NOW;
  const auth = createAuth({
    base: "https://api.test",
    fetch: backend.fetch,
    identity,
    storage,
    now: () => clock,
  });
  return { backend, identity, storage, auth, advance: (ms: number) => (clock += ms) };
};

describe("api session", () => {
  it("exchanges the guest id token once and stores the session", async () => {
    const { backend, auth, storage } = setup();
    const token = await auth.token();
    expect(jwtSubject(token)).toBe("uid-1");
    expect(auth.uid()).toBe("uid-1");
    await auth.token();
    expect(backend.calls.filter((call) => call.path === "/api/auth/exchange")).toHaveLength(1);
    expect(await storage.get(SESSION_KEY)).toContain("uid-1");
  });

  it("refreshes shortly before the access token ends", async () => {
    const { backend, auth, advance } = setup();
    await auth.token();
    advance(6 * 3600 * 1000 - 60_000);
    await auth.token();
    expect(backend.calls.some((call) => call.path === "/api/auth/refresh")).toBe(true);
  });

  it("keeps a still-valid token when the refresh cannot reach the server", async () => {
    const { backend, auth, advance } = setup();
    const first = await auth.token();
    advance(6 * 3600 * 1000 - 120_000);
    backend.down = true;
    expect(await auth.token()).toBe(first);
  });

  it("re-exchanges for a new token and keeps the uid after linking", async () => {
    const { identity, auth, backend } = setup();
    await auth.token();
    identity.provider = "apple.com";
    await auth.reexchange();
    expect(auth.uid()).toBe("uid-1");
    expect(backend.calls.filter((call) => call.path === "/api/auth/exchange")).toHaveLength(2);
  });

  it("answers a network failure with status 0 instead of throwing a raw error", async () => {
    const { backend, auth } = setup();
    backend.down = true;
    const http = createHttp({
      base: "https://api.test",
      fetch: backend.fetch,
      token: () => auth.token(),
    });
    await expect(http.request("GET", "/api/games/solitaire/save")).rejects.toMatchObject({
      status: 0,
      isNetwork: true,
    });
  });

  it("retries once after a 401 with a fresh session", async () => {
    const { backend, auth } = setup();
    let first = true;
    const http = createHttp({
      base: "https://api.test",
      fetch: async (input, init) => {
        if (first && input.includes("/save")) {
          first = false;
          return new Response(JSON.stringify({ error: { code: "x" } }), { status: 401 });
        }
        return backend.fetch(input, init);
      },
      token: () => auth.token(),
      onUnauthorized: () => auth.renew(),
    });
    await expect(http.request("GET", "/api/games/solitaire/save")).resolves.toEqual({ save: null });
  });

  it("forgets the session on sign out", async () => {
    const { auth, storage } = setup();
    await auth.token();
    await auth.signOut();
    expect(auth.uid()).toBeNull();
    expect(await storage.get(SESSION_KEY)).toBeNull();
  });

  it("reports a guest sign-in failure as an ApiError", async () => {
    const { identity, auth } = setup();
    identity.idToken = () => Promise.reject({ code: "auth/network-request-failed" });
    await expect(auth.token()).rejects.toBeInstanceOf(ApiError);
  });
});
