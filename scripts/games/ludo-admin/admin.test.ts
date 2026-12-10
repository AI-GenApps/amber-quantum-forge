import { describe, expect, test } from "bun:test";
import {
  ADMIN_PLAYER_NAME,
  adminBootstrap,
  applyLudoDebugAdminClaim,
  type FirebaseAdminModule,
  LUDO_DEBUG_ADMIN_CLAIM,
  LUDO_DEBUG_ADMIN_CLAIMS,
  parseDiceValues,
  readAdminCredentials,
} from "./admin";
import { run } from "./cli";
import { BASE, createTestEnv, type Handler } from "./test-helpers";

describe("admin credentials", () => {
  test("normalizes a literal \\n private key and defaults the project id", () => {
    const credentials = readAdminCredentials({
      FIREBASE_CLIENT_EMAIL: "svc@w3dev-games.iam.gserviceaccount.com",
      FIREBASE_PRIVATE_KEY: "-----BEGIN KEY-----\\nabc\\n-----END KEY-----\\n",
    });
    expect(credentials.privateKey).toBe("-----BEGIN KEY-----\nabc\n-----END KEY-----\n");
    expect(credentials.projectId).toBe("w3dev-games");
  });

  test("missing credentials is a usage error that names the variables, not their values", () => {
    expect(() => readAdminCredentials({})).toThrow(
      "FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY",
    );
  });

  test("dice values are validated", () => {
    expect(parseDiceValues("6,6,3")).toEqual([6, 6, 3]);
    expect(() => parseDiceValues("6,7")).toThrow();
    expect(() => parseDiceValues("a")).toThrow();
  });
});

describe("ludo debug admin claim", () => {
  test("is the narrowly scoped ludo_debug_admin claim, never the platform admin claim", () => {
    expect(LUDO_DEBUG_ADMIN_CLAIM).toBe("ludo_debug_admin");
    expect(LUDO_DEBUG_ADMIN_CLAIMS).toEqual({ ludo_debug_admin: true });
    expect(LUDO_DEBUG_ADMIN_CLAIMS).not.toHaveProperty("admin");
  });

  test("bootstrap's firebase-admin call writes exactly { ludo_debug_admin: true }", async () => {
    const written: { uid: string; claims: Record<string, unknown> }[] = [];
    const fakeFirebaseAdmin: FirebaseAdminModule = {
      apps: [],
      initializeApp: (_options, name) => ({ name }),
      credential: { cert: () => ({}) },
      auth: () => ({
        setCustomUserClaims: async (uid, claims) => {
          written.push({ uid, claims });
        },
      }),
    };
    await applyLudoDebugAdminClaim(
      fakeFirebaseAdmin,
      { projectId: "p", clientEmail: "svc@example.test", privateKey: "k" },
      "uid-admin",
    );
    expect(written).toEqual([{ uid: "uid-admin", claims: { ludo_debug_admin: true } }]);
    expect(written[0].claims).not.toHaveProperty("admin");
  });
});

const authHandler: Handler = (call) => {
  if (call.url.includes("accounts:signUp")) {
    return {
      json: { idToken: "id-1", refreshToken: "r1", expiresIn: "3600", localId: "uid-admin" },
    };
  }
  if (call.url.includes("securetoken.googleapis.com")) {
    return {
      json: {
        id_token: "id-admin-claims",
        refresh_token: "r2",
        expires_in: "3600",
        user_id: "uid-admin",
      },
    };
  }
  if (call.url === `${BASE}/api/auth/exchange`) {
    return {
      json: {
        accessToken: `access-${(call.body as { idToken: string }).idToken}`,
        expiresIn: 21600,
      },
    };
  }
  return undefined;
};

describe("admin commands", () => {
  test("bootstrap creates the admin player, sets the claim, then re-exchanges a refreshed ID token", async () => {
    process.env.FIREBASE_CLIENT_EMAIL = "svc@example.test";
    process.env.FIREBASE_PRIVATE_KEY = "line1\\nline2";
    const env = createTestEnv(authHandler);
    const claimed: { uid: string; key: string }[] = [];
    await adminBootstrap(env.ctx, async (credentials, uid) => {
      claimed.push({ uid, key: credentials.privateKey });
    });
    expect(claimed).toEqual([{ uid: "uid-admin", key: "line1\nline2" }]);
    const stored = env.ctx.store.require(ADMIN_PLAYER_NAME);
    expect(stored.isAdmin).toBe(true);
    // The API access token was minted from the *refreshed* ID token (the one carrying the claim).
    expect(stored.apiAccessToken?.token).toBe("access-id-admin-claims");
    expect(env.lines.join("\n")).not.toContain("access-");
    expect(env.lines.join("\n")).toContain("custom claim ludo_debug_admin:true set");
  });

  test("dice, grant and expire-turn hit the M2b endpoints with the admin API access token", async () => {
    const env = createTestEnv((call) => {
      if (call.url.endsWith("/admin/matches/m1/dice")) return { json: { queued: 3 } };
      if (call.url.endsWith("/admin/wallet/grant"))
        return { json: { coins: 600, diamonds: 7, granted: { coins: 100, diamonds: 2 } } };
      if (call.url.endsWith("/admin/matches/m1/expire-turn")) {
        return {
          json: {
            match_state: { status: "active", phase: "awaiting_roll", current_player_index: 1 },
          },
        };
      }
      return undefined;
    });
    env.ctx.store.save({
      name: ADMIN_PLAYER_NAME,
      subject: "uid-admin",
      firebaseRefreshToken: "r",
      apiAccessToken: {
        token: "admin-access",
        expiresAt: env.clock.now + 3_600_000,
        baseUrl: BASE,
      },
      isAdmin: true,
      createdAt: "2026-12-10T00:00:00.000Z",
    });
    env.ctx.store.save({
      name: "alice",
      subject: "uid-alice",
      firebaseRefreshToken: "r",
      createdAt: "2026-12-10T00:00:00.000Z",
    });

    await run(["admin", "dice", "m1", "6,6,3"], env.ctx);
    await run(
      ["admin", "grant", "--subject", "alice", "--coins", "100", "--diamonds", "2"],
      env.ctx,
    );
    await run(["admin", "expire-turn", "m1"], env.ctx);

    expect(env.calls.map((call) => call.url)).toEqual([
      `${BASE}/api/games/ludo/debug/admin/matches/m1/dice`,
      `${BASE}/api/games/ludo/debug/admin/wallet/grant`,
      `${BASE}/api/games/ludo/debug/admin/matches/m1/expire-turn`,
    ]);
    expect(env.calls.every((call) => call.headers.authorization === "Bearer admin-access")).toBe(
      true,
    );
    expect(env.calls[0].body).toEqual({ values: [6, 6, 3] });
    expect(env.calls[1].body).toEqual({ subject: "uid-alice", coins: 100, diamonds: 2 });
    expect(env.calls[2].body).toEqual({});
    const output = env.lines.join("\n");
    expect(output).toContain("coins=600");
    expect(output).toContain("diamonds=7");
    expect(output).toContain('granted={"coins":100,"diamonds":2}');
    expect(output).not.toContain("undefined");
  });

  test("expire-turn on a finished match explains the 409 instead of echoing the raw error", async () => {
    const env = createTestEnv((call) =>
      call.url.endsWith("/admin/matches/m1/expire-turn")
        ? {
            status: 409,
            json: { error: { code: "ludo_wrong_phase", message: "The match is not active" } },
          }
        : undefined,
    );
    env.ctx.store.save({
      name: ADMIN_PLAYER_NAME,
      subject: "uid-admin",
      firebaseRefreshToken: "r",
      apiAccessToken: {
        token: "admin-access",
        expiresAt: env.clock.now + 3_600_000,
        baseUrl: BASE,
      },
      isAdmin: true,
      createdAt: "2026-12-10T00:00:00.000Z",
    });
    await expect(run(["admin", "expire-turn", "m1"], env.ctx)).rejects.toThrow(
      "is not active (already finished or not started)",
    );
  });

  test("admin surrender posts the seat to the admin surrender route", async () => {
    const env = createTestEnv((call) =>
      call.url.endsWith("/admin/matches/m1/surrender")
        ? {
            json: {
              match_state: { status: "finished", phase: "finished", winner_order: [1, 0] },
            },
          }
        : undefined,
    );
    env.ctx.store.save({
      name: ADMIN_PLAYER_NAME,
      subject: "uid-admin",
      firebaseRefreshToken: "r",
      apiAccessToken: {
        token: "admin-access",
        expiresAt: env.clock.now + 3_600_000,
        baseUrl: BASE,
      },
      isAdmin: true,
      createdAt: "2026-12-10T00:00:00.000Z",
    });
    await run(["admin", "surrender", "m1", "--seat", "0"], env.ctx);
    expect(env.calls[0].url).toBe(`${BASE}/api/games/ludo/debug/admin/matches/m1/surrender`);
    expect(env.calls[0].method).toBe("POST");
    expect(env.calls[0].headers.authorization).toBe("Bearer admin-access");
    expect(env.calls[0].body).toEqual({ seat: 0 });
    expect(env.lines.join("\n")).toContain("surrendered seat 0 on match m1: status=finished");
    await expect(run(["admin", "surrender", "m1"], env.ctx)).rejects.toThrow("--seat");
    await expect(run(["admin", "surrender", "m1", "--seat", "9"], env.ctx)).rejects.toThrow(
      "--seat",
    );
    expect(env.calls).toHaveLength(1);
  });

  test("admin commands refuse to run before bootstrap", async () => {
    const env = createTestEnv(() => undefined);
    await expect(run(["admin", "dice", "m1", "6"], env.ctx)).rejects.toThrow("admin bootstrap");
  });
});
