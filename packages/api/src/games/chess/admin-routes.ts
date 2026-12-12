/// ADMIN-ONLY test-player endpoint for end-to-end testing online chess against
/// a real person on a phone (the CLI in `scripts/games/chess-admin`). Served at
/// `/api/games/chess/admin/*`; documented in `docs-internal/gaming/chess-admin-cli.md`.
///
///   POST /admin/players   { handle, nickname? } -> a test player's API tokens
///
/// Guard, in this order: `CHESS_TEST_PLAYERS_ENABLED=false` -> the app's normal
/// 404 (kill switch, default enabled); no valid API access token -> 401; the
/// token's uid is not a chess admin -> 403 (live Firebase claim
/// `chess_debug_admin === true`, platform claim `admin === true`, or the
/// `ADMIN_UIDS` allowlist; checked live, not from the possibly stale token);
/// bad body -> 400.
///
/// A test player is an ordinary account whose uid is `chess-test:<handle>`.
/// `/api/auth/exchange` refuses that namespace, so a real Firebase identity can
/// never collide with one. It has its own `users` row (synthetic
/// `chess-test:<handle>@firebase-uid.invalid` email) and an `auth` row with
/// provider `chess-test`, which keeps it distinguishable without a migration.
/// The returned tokens work on every chess HTTP route and on the WebSocket.
import type { Context } from "hono";
import { Hono } from "hono";
import { TEST_PLAYER_UID_PREFIX, upsertUserForFirebaseIdentity } from "../../lib/identity";
import { issueApiSession, verifyApiToken } from "../../routes/auth-tokens";
import { FirebaseClaimAdminAuthorizer, type LudoAdminAuthorizer } from "../ludo/admin-auth";
import { ChessError } from "./errors";
import { configuredChessService } from "./routes";
import type { ChessService } from "./service";
import { parseUsername } from "./username";
import { asObject } from "./validation";

/** Firebase custom claim that authorizes ONLY the chess admin routes. */
export const CHESS_DEBUG_ADMIN_CLAIM = "chess_debug_admin";
const CHESS_TEST_PROVIDER = "chess-test";

const HANDLE_PATTERN = /^[a-z0-9][a-z0-9_-]{0,31}$/;

export interface ChessTestSession {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  tokenType: "Bearer";
}

export interface ChessAdminRouteDependencies {
  service: ChessService;
  authorizer?: LudoAdminAuthorizer;
  /** Finds or creates the account behind `uid` and issues API tokens for it. */
  provisionSession?: (uid: string, displayName: string) => Promise<ChessTestSession>;
}

/** The production provisioner: `users` + `auth` rows for the uid, then a bound refresh token. */
export async function provisionTestPlayerSession(
  uid: string,
  displayName: string,
): Promise<ChessTestSession> {
  const { user, authRecord } = await upsertUserForFirebaseIdentity({
    uid,
    email: null,
    emailVerified: false,
    provider: CHESS_TEST_PROVIDER,
    name: displayName,
    admin: false,
  });
  return issueApiSession({
    userId: user.id,
    authId: authRecord.id,
    uid,
    email: null,
    emailVerified: false,
    provider: CHESS_TEST_PROVIDER,
    admin: false,
  });
}

function parseHandle(body: Record<string, unknown>): string {
  const handle = typeof body.handle === "string" ? body.handle.trim().toLowerCase() : "";
  if (!HANDLE_PATTERN.test(handle)) {
    throw new ChessError(
      400,
      "chess_invalid_request",
      "handle must be 1-32 characters of a-z, 0-9, _ or -, starting with a letter or digit",
    );
  }
  return handle;
}

export function createChessAdminRoutes(dependencies: ChessAdminRouteDependencies): Hono {
  const { service } = dependencies;
  const authorizer =
    dependencies.authorizer ?? new FirebaseClaimAdminAuthorizer({ claim: CHESS_DEBUG_ADMIN_CLAIM });
  const provisionSession = dependencies.provisionSession ?? provisionTestPlayerSession;
  const routes = new Hono();

  routes.onError((error, c) => {
    if (error instanceof ChessError) return c.json(error.response(), error.status);
    console.error("chess admin route error", error);
    const unexpected = new ChessError(503, "chess_unavailable", "Chess is temporarily unavailable");
    return c.json(unexpected.response(), unexpected.status);
  });

  async function adminUid(c: Context): Promise<string> {
    const verification = await verifyApiToken(c.req.header("Authorization"));
    const uid = verification.ok ? verification.payload.sub : null;
    if (typeof uid !== "string" || uid.length === 0 || uid.length > 128) {
      throw new ChessError(
        401,
        "chess_authentication_required",
        "A valid API access token is required",
      );
    }
    if (!(await authorizer.isAdmin(uid))) {
      throw new ChessError(403, "chess_forbidden_role", "Admin access is required");
    }
    return uid;
  }

  routes.post("/players", async (c) => {
    if ((process.env.CHESS_TEST_PLAYERS_ENABLED ?? "").trim().toLowerCase() === "false") {
      return c.notFound();
    }
    const admin = await adminUid(c);
    let raw: unknown;
    try {
      raw = await c.req.json();
    } catch {
      raw = {};
    }
    const body = asObject(raw);
    const handle = parseHandle(body);
    const nickname = parseUsername(
      { nickname: body.nickname ?? `Test_${handle.replace(/-/g, "_")}`.slice(0, 20) },
      "other",
    );
    const uid = `${TEST_PLAYER_UID_PREFIX}${handle}`;
    const session = await provisionSession(uid, nickname);
    const profile = await service.setNickname(uid, { nickname }, "other");
    console.info(JSON.stringify({ event: "chess_admin_test_player", admin, uid }));
    return c.json({ uid, handle, profile, ...session });
  });

  return routes;
}

export function createConfiguredChessAdminRoutes(): Hono {
  return createChessAdminRoutes({ service: configuredChessService() });
}
