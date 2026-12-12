import { createMemoryAdapter } from "@web-games/kit";
import { describe, expect, it, vi } from "vitest";
import { createAuth, jwtSubject, SESSION_KEY } from "../../src/online/net/auth";
import { ApiError, createHttp } from "../../src/online/net/http";

const jwt = (sub: string): string => {
  const body = btoa(JSON.stringify({ sub })).replace(/=+$/, "");
  return `h.${body}.s`;
};
const json = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const setup = (routes: Record<string, () => Response>) => {
  const calls: Array<{ url: string; body: unknown }> = [];
  const fetchFn = vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, body: init?.body === undefined ? null : JSON.parse(String(init.body)) });
    const path = url.replace("https://api.test", "");
    const route = routes[path];
    if (!route) throw new TypeError("offline");
    return route();
  });
  const storage = createMemoryAdapter();
  let clock = 0;
  const idToken = vi.fn(async () => "firebase-token");
  const auth = createAuth({
    base: "https://api.test",
    fetch: fetchFn,
    identity: { idToken },
    storage,
    now: () => clock,
  });
  return {
    auth,
    calls,
    fetchFn,
    storage,
    idToken,
    advance: (ms: number) => {
      clock += ms;
    },
  };
};

const issued = (sub: string, expiresIn = 3600) =>
  json(200, { accessToken: jwt(sub), refreshToken: `rt-${sub}`, expiresIn });

describe("guest auth", () => {
  it("reads the subject of a token", () => {
    expect(jwtSubject(jwt("uid-1"))).toBe("uid-1");
    expect(jwtSubject("nope")).toBeNull();
  });

  it("exchanges the Firebase token once, even for simultaneous callers", async () => {
    const t = setup({ "/api/auth/exchange": () => issued("u1") });
    const [a, b] = await Promise.all([t.auth.token(), t.auth.token()]);
    expect(a).toBe(b);
    expect(t.calls).toEqual([
      { url: "https://api.test/api/auth/exchange", body: { idToken: "firebase-token" } },
    ]);
    expect(t.auth.uid()).toBe("u1");
    expect(await t.storage.get(SESSION_KEY)).toContain("rt-u1");
  });

  it("reuses a stored session without calling the server", async () => {
    const first = setup({ "/api/auth/exchange": () => issued("u1") });
    await first.auth.token();
    const stored = await first.storage.get(SESSION_KEY);
    const second = setup({});
    await second.storage.set(SESSION_KEY, stored ?? "");
    expect(await second.auth.token()).toBe(jwt("u1"));
    expect(second.fetchFn).not.toHaveBeenCalled();
  });

  it("refreshes shortly before expiry and falls back to a fresh sign-in when refresh is refused", async () => {
    let refuse = false;
    const t = setup({
      "/api/auth/exchange": () => issued("u1", 600),
      "/api/auth/refresh": () => (refuse ? json(401, {}) : issued("u1", 600)),
    });
    await t.auth.token();
    t.advance(400_000);
    await t.auth.token();
    expect(t.calls.map((call) => call.url)).toEqual([
      "https://api.test/api/auth/exchange",
      "https://api.test/api/auth/refresh",
    ]);
    refuse = true;
    t.advance(400_000);
    await t.auth.token();
    expect(t.calls.at(-1)?.url).toBe("https://api.test/api/auth/exchange");
  });

  it("keeps a still-valid token when the refresh fails only for lack of network", async () => {
    const t = setup({ "/api/auth/exchange": () => issued("u1", 900) });
    await t.auth.token();
    t.advance(700_000);
    expect(await t.auth.token()).toBe(jwt("u1"));
  });

  it("reports a failed guest sign-in as an error", async () => {
    const t = setup({});
    t.idToken.mockRejectedValueOnce(new Error("blocked"));
    await expect(t.auth.token()).rejects.toMatchObject({ code: "guest_sign_in_failed" });
    expect(await t.auth.renew()).toBe(false);
  });
});

describe("http client", () => {
  it("sends the bearer token and retries once after a 401 renewed it", async () => {
    let token = "old";
    const seen: Array<string | undefined> = [];
    const fetchFn = vi.fn(async (_url: string, init?: RequestInit) => {
      const headers = init?.headers as Record<string, string>;
      seen.push(headers.Authorization);
      return seen.length === 1
        ? json(401, { error: { code: "unauthorized", message: "no" } })
        : json(200, { ok: 1 });
    });
    const http = createHttp({
      base: "https://api.test",
      fetch: fetchFn,
      token: async () => token,
      onUnauthorized: async () => {
        token = "new";
        return true;
      },
    });
    expect(await http.request("GET", "/x")).toEqual({ ok: 1 });
    expect(seen).toEqual(["Bearer old", "Bearer new"]);
  });

  it("turns error bodies into ApiError with the attached match", async () => {
    const http = createHttp({
      base: "https://api.test",
      fetch: async () =>
        json(409, { error: { code: "chess_stale_seq", message: "stale" }, match: { id: "m" } }),
      token: async () => null,
    });
    const error = await http.request("POST", "/x", {}).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 409, code: "chess_stale_seq", match: { id: "m" } });
  });

  it("maps a thrown fetch to a network error", async () => {
    const http = createHttp({
      base: "https://api.test",
      fetch: async () => {
        throw new TypeError("offline");
      },
      token: async () => null,
    });
    const error = await http
      .request("GET", "/x", undefined, false)
      .catch((caught: unknown) => caught);
    expect(error).toMatchObject({ status: 0, code: "network_error" });
    expect((error as ApiError).isNetwork).toBe(true);
  });
});

describe("re-exchange after linking", () => {
  it("asks for a fresh Firebase token and replaces the stored session", async () => {
    let call = 0;
    const t = setup({ "/api/auth/exchange": () => issued(`u${++call}`) });
    await t.auth.token();
    expect(t.idToken).toHaveBeenLastCalledWith(false);
    await t.auth.reexchange();
    expect(t.idToken).toHaveBeenLastCalledWith(true);
    expect(t.auth.uid()).toBe("u2");
    expect(await t.storage.get(SESSION_KEY)).toContain("rt-u2");
  });

  it("keeps the old session when the exchange fails", async () => {
    let fail = false;
    const t = setup({
      "/api/auth/exchange": () => (fail ? json(500, {}) : issued("u1")),
    });
    await t.auth.token();
    fail = true;
    await expect(t.auth.reexchange()).rejects.toMatchObject({ code: "auth_500" });
    expect(t.auth.uid()).toBe("u1");
  });
});
