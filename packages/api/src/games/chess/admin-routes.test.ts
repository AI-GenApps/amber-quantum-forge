import { Hono } from "hono";
import { afterEach, describe, expect, it, vi } from "vitest";
import { signAccessToken } from "../../lib/jwt";
import { FirebaseClaimAdminAuthorizer } from "../ludo/admin-auth";
import {
  CHESS_DEBUG_ADMIN_CLAIM,
  type ChessTestSession,
  createChessAdminRoutes,
} from "./admin-routes";
import { createChessRoutes } from "./routes";
import { harness } from "./test-helpers";

const ADMIN = "admin-uid";

const token = (uid: string) =>
  signAccessToken({
    sub: uid,
    uid,
    email: null,
    emailVerified: false,
    provider: "anonymous",
    admin: false,
  });

/** Stands in for the DB-backed provisioner: signs a real API JWT for the uid. */
const provisionSession = vi.fn(async (uid: string): Promise<ChessTestSession> => {
  return {
    accessToken: await token(uid),
    refreshToken: `rt1.1.${uid}`,
    expiresIn: 21600,
    tokenType: "Bearer",
  };
});

function build() {
  const h = harness();
  const app = new Hono();
  app.route(
    "/games/chess/admin",
    createChessAdminRoutes({
      service: h.service,
      authorizer: { isAdmin: async (uid) => uid === ADMIN },
      provisionSession,
    }),
  );
  app.route("/games/chess", createChessRoutes({ service: h.service }));
  const createPlayer = async (bearer: string | null, body: unknown = { handle: "tester" }) => {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (bearer) headers.Authorization = `Bearer ${bearer}`;
    const res = await app.request("/games/chess/admin/players", {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });
    return { status: res.status, json: (await res.json()) as Record<string, any> };
  };
  return { h, app, createPlayer };
}

afterEach(() => {
  provisionSession.mockClear();
  vi.unstubAllEnvs();
});

describe("POST /games/chess/admin/players authorization", () => {
  it("answers 401 without a valid API access token and never provisions", async () => {
    const { createPlayer, app } = build();
    for (const bearer of [null, "not-a-jwt"]) {
      const res = await createPlayer(bearer);
      expect(res.status).toBe(401);
      expect(res.json.error.code).toBe("chess_authentication_required");
    }
    const wrongScheme = await app.request("/games/chess/admin/players", {
      method: "POST",
      headers: { Authorization: `Basic ${await token(ADMIN)}` },
    });
    expect(wrongScheme.status).toBe(401);
    expect(provisionSession).not.toHaveBeenCalled();
  });

  it("answers 403 for an authenticated non-admin and never provisions", async () => {
    const { createPlayer } = build();
    const res = await createPlayer(await token("real-firebase-uid"));
    expect(res.status).toBe(403);
    expect(res.json.error.code).toBe("chess_forbidden_role");
    expect(provisionSession).not.toHaveBeenCalled();
  });

  it("answers 404 when the kill switch CHESS_TEST_PLAYERS_ENABLED=false is set", async () => {
    vi.stubEnv("CHESS_TEST_PLAYERS_ENABLED", "false");
    const { app } = build();
    const res = await app.request("/games/chess/admin/players", {
      method: "POST",
      headers: { Authorization: `Bearer ${await token(ADMIN)}` },
      body: JSON.stringify({ handle: "tester" }),
    });
    expect(res.status).toBe(404);
    expect(provisionSession).not.toHaveBeenCalled();
  });

  it("authorizes on the chess_debug_admin claim, the platform admin claim, or neither", async () => {
    const claims: Record<string, Record<string, unknown>> = {
      scoped: { [CHESS_DEBUG_ADMIN_CLAIM]: true },
      platform: { admin: true },
      ludoOnly: { ludo_debug_admin: true },
      none: {},
    };
    const authorizer = new FirebaseClaimAdminAuthorizer({
      claim: CHESS_DEBUG_ADMIN_CLAIM,
      lookupClaims: async (uid) => claims[uid] ?? null,
    });
    expect(await authorizer.isAdmin("scoped")).toBe(true);
    expect(await authorizer.isAdmin("platform")).toBe(true);
    expect(await authorizer.isAdmin("ludoOnly")).toBe(false);
    expect(await authorizer.isAdmin("none")).toBe(false);
    expect(await authorizer.isAdmin("unknown")).toBe(false);
  });
});

describe("POST /games/chess/admin/players", () => {
  it("creates a namespaced test player with tokens and a nickname (200)", async () => {
    const { createPlayer, h } = build();
    const res = await createPlayer(await token(ADMIN), {
      handle: "Tester_1",
      nickname: "RookBot",
    });
    expect(res.status).toBe(200);
    expect(res.json.uid).toBe("chess-test:tester_1");
    expect(res.json.handle).toBe("tester_1");
    expect(res.json.tokenType).toBe("Bearer");
    expect(res.json.expiresIn).toBe(21600);
    expect(typeof res.json.refreshToken).toBe("string");
    expect(res.json.profile).toMatchObject({ uid: "chess-test:tester_1", nickname: "RookBot" });
    expect(provisionSession).toHaveBeenCalledWith("chess-test:tester_1", "RookBot");
    expect((await h.service.getProfile("chess-test:tester_1")).nickname).toBe("RookBot");
  });

  it("defaults the nickname and reuses the player on a second call", async () => {
    const { createPlayer } = build();
    const first = await createPlayer(await token(ADMIN), { handle: "bot" });
    const second = await createPlayer(await token(ADMIN), { handle: "bot" });
    expect(first.json.uid).toBe(second.json.uid);
    expect(first.json.profile.nickname).toBe("Test_bot");
    expect(second.json.profile.rating).toBe(first.json.profile.rating);
  });

  it("rejects bad handles and nicknames (400)", async () => {
    const { createPlayer } = build();
    const bearer = await token(ADMIN);
    for (const body of [
      {},
      { handle: "" },
      { handle: "Has Space" },
      { handle: "a:b" },
      { handle: "x".repeat(33) },
      { handle: "-lead" },
      { handle: 7 },
    ]) {
      const res = await createPlayer(bearer, body);
      expect(res.status, JSON.stringify(body)).toBe(400);
      expect(res.json.error.code).toBe("chess_invalid_request");
    }
    for (const nickname of ["x", "<b>bold</b>", "Robo Rival", "guest_rook"]) {
      const res = await createPlayer(bearer, { handle: "ok", nickname });
      expect(res.status, nickname).toBe(400);
      expect(res.json.error.code).toBe("invalid_username");
    }
    expect(provisionSession).not.toHaveBeenCalled();
  });

  it("issues a token that works on normal chess routes: a test player plays a real player", async () => {
    const { createPlayer, app } = build();
    const created = await createPlayer(await token(ADMIN), { handle: "opponent" });
    const bearer = created.json.accessToken as string;
    const call = async (auth: string, method: string, path: string, body?: unknown) => {
      const res = await app.request(`/games/chess${path}`, {
        method,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${auth}` },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      return { status: res.status, json: (await res.json()) as Record<string, any> };
    };

    const profile = await call(bearer, "GET", "/profile");
    expect(profile.status).toBe(200);
    expect(profile.json.profile.uid).toBe("chess-test:opponent");

    const room = await call(await token("real-player"), "POST", "/rooms", {
      baseSeconds: 600,
      incrementSeconds: 0,
      color: "white",
    });
    expect(room.status).toBe(201);
    const joined = await call(bearer, "POST", `/rooms/${room.json.room.code}/join`);
    expect(joined.status).toBe(200);
    expect(joined.json.match.yourColor).toBe("black");
    const matchId = joined.json.match.id as string;
    const move = await call(await token("real-player"), "POST", `/matches/${matchId}/move`, {
      clientMoveId: "move-000001",
      uci: "e2e4",
      expectedSeq: joined.json.match.seq,
    });
    expect(move.status).toBe(200);
  });
});

describe("provisionTestPlayerSession", () => {
  it("upserts an email-less account under provider chess-test and issues a non-admin session", async () => {
    vi.resetModules();
    const upsert = vi.fn(async () => ({ user: { id: 7 }, authRecord: { id: 9 } }));
    const issue = vi.fn(async () => ({
      accessToken: "a",
      refreshToken: "r",
      expiresIn: 21600,
      tokenType: "Bearer" as const,
    }));
    vi.doMock("../../lib/identity", () => ({
      TEST_PLAYER_UID_PREFIX: "chess-test:",
      upsertUserForFirebaseIdentity: upsert,
    }));
    vi.doMock("../../routes/auth-tokens", () => ({
      issueApiSession: issue,
      verifyApiToken: vi.fn(),
    }));
    const { provisionTestPlayerSession: provision } = await import("./admin-routes");
    expect(await provision("chess-test:bot", "Test bot")).toMatchObject({ accessToken: "a" });
    expect(upsert).toHaveBeenCalledWith({
      uid: "chess-test:bot",
      email: null,
      emailVerified: false,
      provider: "chess-test",
      name: "Test bot",
      admin: false,
    });
    expect(issue).toHaveBeenCalledWith({
      userId: 7,
      authId: 9,
      uid: "chess-test:bot",
      email: null,
      emailVerified: false,
      provider: "chess-test",
      admin: false,
    });
    vi.doUnmock("../../lib/identity");
    vi.doUnmock("../../routes/auth-tokens");
  });
});
