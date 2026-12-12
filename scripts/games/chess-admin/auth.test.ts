import { describe, expect, test } from "bun:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { UsageError } from "../ludo-admin/args";
import { adminAccessToken, playerAccessToken, provisionPlayer } from "./auth";
import type { Ctx } from "./context";
import { ChessApiError } from "./http";
import { PlayerStore } from "./store";

interface Call {
  method: string;
  url: string;
  headers: Record<string, string>;
  body: unknown;
}

function setup(
  handler: (call: Call) => { status?: number; json?: unknown },
  env: NodeJS.ProcessEnv = {},
) {
  const calls: Call[] = [];
  const clock = { now: 1_800_000_000_000 };
  const ctx: Ctx = {
    fetch: async (input, init) => {
      const raw = typeof init?.body === "string" ? init.body : undefined;
      const call: Call = {
        method: init?.method ?? "GET",
        url: String(input),
        headers: (init?.headers ?? {}) as Record<string, string>,
        body: raw?.startsWith("{") ? JSON.parse(raw) : raw,
      };
      calls.push(call);
      const reply = handler(call);
      return new Response(JSON.stringify(reply.json ?? {}), { status: reply.status ?? 200 });
    },
    now: () => clock.now,
    sleep: async () => undefined,
    rng: () => 0.5,
    out: () => undefined,
    apiKey: () => "web-api-key",
    openSocket: () => {
      throw new Error("no sockets here");
    },
    store: new PlayerStore(join(mkdtempSync(join(tmpdir(), "chess-admin-")), "players.json")),
    baseUrl: "https://backend.test",
    env,
  };
  return { ctx, calls, clock };
}

const playerReply = (uid: string, token: string) => ({
  json: {
    uid,
    accessToken: token,
    refreshToken: `rt1.1.${token}`,
    expiresIn: 21600,
    profile: { nickname: "Test bot" },
  },
});

describe("admin credential", () => {
  test("CHESS_ADMIN_TOKEN wins and no network is used", async () => {
    const { ctx, calls } = setup(() => ({}), { CHESS_ADMIN_TOKEN: "admin-jwt" });
    expect(await adminAccessToken(ctx)).toBe("admin-jwt");
    expect(calls).toHaveLength(0);
  });

  test("without a credential the error explains how to get one", async () => {
    const { ctx } = setup(() => ({}));
    await expect(adminAccessToken(ctx)).rejects.toThrow(UsageError);
    await expect(adminAccessToken(ctx)).rejects.toThrow(/admin bootstrap/);
  });

  test("the cached ladder refreshes the Firebase token, exchanges it, and reuses the result", async () => {
    const { ctx, calls } = setup((call) => {
      if (call.url.includes("securetoken")) {
        return {
          json: { id_token: "id1", refresh_token: "fr2", expires_in: "3600", user_id: "admin-sub" },
        };
      }
      return { json: { accessToken: "api1", expiresIn: 21600 } };
    });
    ctx.store.saveAdmin({ subject: "admin-sub", firebaseRefreshToken: "fr1" });
    expect(await adminAccessToken(ctx)).toBe("api1");
    expect(await adminAccessToken(ctx)).toBe("api1");
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v1/token",
      "/api/auth/exchange",
    ]);
    expect(ctx.store.admin()?.firebaseRefreshToken).toBe("fr2");
  });
});

describe("test players", () => {
  test("provisioning posts the handle with the admin bearer and caches the tokens", async () => {
    const { ctx, calls } = setup(() => playerReply("chess-test:bot", "p1"), {
      CHESS_ADMIN_TOKEN: "admin-jwt",
    });
    const player = await provisionPlayer(ctx, "bot");
    expect(calls[0]).toMatchObject({
      method: "POST",
      url: "https://backend.test/api/games/chess/admin/players",
      headers: { authorization: "Bearer admin-jwt" },
      body: { handle: "bot" },
    });
    expect(player.uid).toBe("chess-test:bot");
    expect(ctx.store.player("bot")?.accessToken.token).toBe("p1");
  });

  test("a 403 from the endpoint is reported without leaking tokens", async () => {
    const { ctx } = setup(
      () => ({
        status: 403,
        json: { error: { code: "chess_forbidden_role", message: "Admin access is required" } },
      }),
      { CHESS_ADMIN_TOKEN: "secret-admin-jwt" },
    );
    const error = await provisionPlayer(ctx, "bot").catch((cause: unknown) => cause);
    expect(error).toBeInstanceOf(ChessApiError);
    expect((error as Error).message).toContain("403 chess_forbidden_role");
    expect((error as Error).message).not.toContain("secret-admin-jwt");
  });

  test("an expiring token is renewed through /api/auth/refresh, else re-provisioned", async () => {
    let refreshOk = true;
    const { ctx, calls, clock } = setup(
      (call) => {
        if (call.url.endsWith("/api/auth/refresh")) {
          return refreshOk
            ? { json: { accessToken: "p2", refreshToken: "rt1.1.r2", expiresIn: 21600 } }
            : { status: 401, json: { error: "Invalid" } };
        }
        return playerReply("chess-test:bot", "p3");
      },
      { CHESS_ADMIN_TOKEN: "admin-jwt" },
    );
    await provisionPlayer(ctx, "bot");
    expect(await playerAccessToken(ctx, "bot")).toBe("p3");
    clock.now += 6 * 3_600_000;
    expect(await playerAccessToken(ctx, "bot")).toBe("p2");
    expect(ctx.store.player("bot")?.refreshToken).toBe("rt1.1.r2");
    refreshOk = false;
    clock.now += 6 * 3_600_000;
    expect(await playerAccessToken(ctx, "bot")).toBe("p3");
    expect(calls.filter((call) => call.url.endsWith("/admin/players"))).toHaveLength(2);
  });
});
