import { describe, expect, test } from "bun:test";
import { LudoApi } from "./api";
import { PlayerAuth, signUpPlayer } from "./auth";
import { BASE, createTestEnv, type Handler } from "./test-helpers";

const firebaseHandler: Handler = (call) => {
  if (call.url.includes("accounts:signUp")) {
    return {
      json: {
        idToken: "id-1",
        refreshToken: "fb-refresh-1",
        expiresIn: "3600",
        localId: "uid-new",
      },
    };
  }
  if (call.url.includes("securetoken.googleapis.com")) {
    return {
      json: {
        id_token: "id-2",
        refresh_token: "fb-refresh-2",
        expires_in: "3600",
        user_id: "uid-new",
      },
    };
  }
  if (call.url === `${BASE}/api/auth/exchange`) {
    return {
      json: {
        accessToken: `access-for-${(call.body as { idToken: string }).idToken}`,
        expiresIn: 21600,
      },
    };
  }
  if (call.url === `${BASE}/api/games/ludo/debug/session`) {
    return {
      json: {
        game_token: `game-for-${call.headers.authorization}`,
        subject: "uid-new",
        expires_in: 300,
      },
    };
  }
  return undefined;
};

describe("auth ladder", () => {
  test("signs up anonymously, exchanges, opens a session and caches every rung", async () => {
    const env = createTestEnv(firebaseHandler);
    const player = await signUpPlayer(env.ctx, "alice");
    expect(player.subject).toBe("uid-new");

    const auth = new PlayerAuth(env.ctx, "alice");
    const gameToken = await auth.gameToken("debug");
    expect(gameToken).toBe("game-for-Bearer access-for-id-1");
    const urls = env.calls.map((call) => new URL(call.url).pathname);
    expect(urls).toEqual([
      "/v1/accounts:signUp",
      "/api/auth/exchange",
      "/api/games/ludo/debug/session",
    ]);
    expect(env.calls[0].body).toEqual({ returnSecureToken: true });

    // Second call is served from the players file: no new HTTP traffic.
    expect(await auth.gameToken("debug")).toBe(gameToken);
    expect(env.calls).toHaveLength(3);
  });

  test("refreshes transparently once the game token is about to expire", async () => {
    const env = createTestEnv(firebaseHandler);
    await signUpPlayer(env.ctx, "alice");
    const auth = new PlayerAuth(env.ctx, "alice");
    await auth.gameToken("debug");
    env.calls.length = 0;

    env.clock.now += 290_000; // game token (300s) is inside the 45s safety margin; ID/API tokens are not
    await auth.gameToken("debug");
    expect(env.calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/api/games/ludo/debug/session",
    ]);

    env.calls.length = 0;
    env.clock.now += 7 * 3_600_000; // Firebase ID + API tokens expired too: securetoken refresh + exchange + session
    await auth.gameToken("debug");
    expect(env.calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v1/token",
      "/api/auth/exchange",
      "/api/games/ludo/debug/session",
    ]);
    expect(env.calls[0].rawBody).toBe("grant_type=refresh_token&refresh_token=fb-refresh-1");
    expect(env.ctx.store.require("alice").firebaseRefreshToken).toBe("fb-refresh-2");
  });

  test("a 401 from a game route drops cached tokens and retries once with a fresh session", async () => {
    let gameCalls = 0;
    const env = createTestEnv((call) => {
      if (call.url === `${BASE}/api/games/ludo/debug/wallet`) {
        gameCalls++;
        return gameCalls === 1
          ? {
              status: 401,
              json: { error: { code: "ludo_authentication_required", message: "no" } },
            }
          : { json: { coins: 5, diamonds: 1 } };
      }
      return firebaseHandler(call);
    });
    await signUpPlayer(env.ctx, "alice");
    const api = new LudoApi(env.ctx, new PlayerAuth(env.ctx, "alice"));
    expect(await api.wallet()).toEqual({ coins: 5, diamonds: 1 });
    expect(gameCalls).toBe(2);
  });

  test("error messages never contain the Firebase API key", async () => {
    const env = createTestEnv(() => ({
      status: 400,
      json: { error: { message: "CONFIGURATION_NOT_FOUND" } },
    }));
    const failure = await signUpPlayer(env.ctx, "alice").catch((error: Error) => error);
    expect(failure).toBeInstanceOf(Error);
    expect((failure as Error).message).toContain("CONFIGURATION_NOT_FOUND");
    expect((failure as Error).message).not.toContain("TEST-API-KEY-SECRET");
  });
});
