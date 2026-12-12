import { createRequire } from "node:module";
import { join } from "node:path";
import { UsageError } from "../ludo-admin/args";
import { type Ctx, REPO_ROOT } from "./context";
import { requestJson } from "./http";
import type { CachedToken, StoredAdmin, StoredPlayer } from "./store";

const IDENTITY_TOOLKIT = "https://identitytoolkit.googleapis.com/v1";
const SECURE_TOKEN = "https://securetoken.googleapis.com/v1/token";
const DEFAULT_FIREBASE_PROJECT_ID = "w3dev-games";
/** Refresh this long before a token's real expiry. */
const MARGIN_MS = 5 * 60_000;

/**
 * Narrowly scoped Firebase custom claim that authorizes ONLY the chess admin
 * routes (must match `CHESS_DEBUG_ADMIN_CLAIM` in
 * packages/api/src/games/chess/admin-routes.ts). Never set the platform `admin`
 * claim from debug tooling.
 */
const CHESS_DEBUG_ADMIN_CLAIM = "chess_debug_admin";

const valid = (token: CachedToken | undefined, now: number): token is CachedToken =>
  token !== undefined && token.expiresAt - MARGIN_MS > now;

interface FirebaseTokens {
  idToken: string;
  refreshToken: string;
  expiresInSeconds: number;
  uid: string;
}

async function firebaseSignUp(ctx: Ctx): Promise<FirebaseTokens> {
  const json = (await requestJson(
    ctx,
    `${IDENTITY_TOOLKIT}/accounts:signUp?key=${encodeURIComponent(ctx.apiKey())}`,
    "Firebase anonymous sign-up",
    { method: "POST", body: { returnSecureToken: true } },
  )) as { idToken: string; refreshToken: string; expiresIn: string; localId: string };
  return {
    idToken: json.idToken,
    refreshToken: json.refreshToken,
    expiresInSeconds: Number(json.expiresIn),
    uid: json.localId,
  };
}

async function firebaseRefresh(ctx: Ctx, refreshToken: string): Promise<FirebaseTokens> {
  const json = (await requestJson(
    ctx,
    `${SECURE_TOKEN}?key=${encodeURIComponent(ctx.apiKey())}`,
    "Firebase token refresh",
    {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      rawBody: `grant_type=refresh_token&refresh_token=${encodeURIComponent(refreshToken)}`,
    },
  )) as { id_token: string; refresh_token: string; expires_in: string; user_id: string };
  return {
    idToken: json.id_token,
    refreshToken: json.refresh_token,
    expiresInSeconds: Number(json.expires_in),
    uid: json.user_id,
  };
}

interface AdminCredentials {
  projectId: string;
  clientEmail: string;
  privateKey: string;
}

/** Reads the Firebase service account from FIREBASE_* env vars (the same ones the API and ludo-admin use). */
function readAdminCredentials(env: NodeJS.ProcessEnv): AdminCredentials {
  const clientEmail = env.FIREBASE_CLIENT_EMAIL;
  const rawKey = env.FIREBASE_PRIVATE_KEY;
  if (!clientEmail || !rawKey) {
    throw new UsageError(
      "admin bootstrap needs FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY (a Firebase service account) in the environment",
    );
  }
  return {
    projectId: env.FIREBASE_PROJECT_ID ?? DEFAULT_FIREBASE_PROJECT_ID,
    clientEmail,
    privateKey: rawKey.replace(/\\n/g, "\n"),
  };
}

/** The slice of firebase-admin used here (it is a dependency of packages/api, not hoisted). */
interface FirebaseAdminModule {
  apps: ({ name: string } | null)[];
  initializeApp(options: Record<string, unknown>, name: string): { name: string };
  credential: { cert(credentials: AdminCredentials): unknown };
  auth(app: { name: string }): {
    setCustomUserClaims(uid: string, claims: Record<string, unknown>): Promise<void>;
  };
}

export type ClaimSetter = (credentials: AdminCredentials, uid: string) => Promise<void>;

const setChessAdminClaim: ClaimSetter = async (credentials, uid) => {
  const requireFromApi = createRequire(join(REPO_ROOT, "packages/api/package.json"));
  const firebaseAdmin = requireFromApi("firebase-admin") as FirebaseAdminModule;
  const app =
    firebaseAdmin.apps.find((candidate) => candidate?.name === "chess-admin-cli") ??
    firebaseAdmin.initializeApp(
      { credential: firebaseAdmin.credential.cert(credentials), projectId: credentials.projectId },
      "chess-admin-cli",
    );
  // Replaces the claims of the dedicated CLI user (exactly the chess claim, never `admin`).
  await firebaseAdmin.auth(app).setCustomUserClaims(uid, { [CHESS_DEBUG_ADMIN_CLAIM]: true });
};

async function exchange(ctx: Ctx, idToken: string): Promise<CachedToken> {
  const json = (await requestJson(
    ctx,
    `${ctx.baseUrl}/api/auth/exchange`,
    "POST /api/auth/exchange",
    { method: "POST", body: { idToken } },
  )) as { accessToken: string; expiresIn: number };
  return { token: json.accessToken, expiresAt: ctx.now() + json.expiresIn * 1000 };
}

/**
 * Creates the CLI's admin user (anonymous Firebase) and grants it the
 * `chess_debug_admin` claim with the service account from the environment.
 */
export async function adminBootstrap(
  ctx: Ctx,
  claimSetter: ClaimSetter = setChessAdminClaim,
): Promise<void> {
  const credentials = readAdminCredentials(ctx.env);
  const existing = ctx.store.admin();
  const signedUp = existing ? undefined : await firebaseSignUp(ctx);
  const subject = existing?.subject ?? signedUp?.uid ?? "";
  await claimSetter(credentials, subject);
  const refreshToken = existing?.firebaseRefreshToken ?? signedUp?.refreshToken ?? "";
  ctx.store.saveAdmin({ subject, firebaseRefreshToken: refreshToken });
  // Claims only appear in a freshly minted ID token, so refresh before exchanging.
  await adminAccessToken(ctx, true);
  ctx.out(
    `admin ready subject=${subject} (custom claim ${CHESS_DEBUG_ADMIN_CLAIM}:true set; add the uid to ADMIN_UIDS instead if you cannot set claims)`,
  );
}

/** Admin API access token: CHESS_ADMIN_TOKEN, else the cached Firebase -> exchange ladder. */
export async function adminAccessToken(ctx: Ctx, forceFresh = false): Promise<string> {
  const override = ctx.env.CHESS_ADMIN_TOKEN;
  if (override) return override;
  const admin = ctx.store.admin();
  if (!admin) {
    throw new UsageError(
      "No admin credential. Run `admin bootstrap` (needs FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY) or set CHESS_ADMIN_TOKEN to an admin API access token.",
    );
  }
  const now = ctx.now();
  if (
    !forceFresh &&
    valid(admin.apiAccessToken, now) &&
    admin.apiAccessToken.baseUrl === ctx.baseUrl
  ) {
    return admin.apiAccessToken.token;
  }
  let idToken = admin.idToken;
  if (forceFresh || !valid(idToken, now)) {
    const tokens = await firebaseRefresh(ctx, admin.firebaseRefreshToken);
    idToken = { token: tokens.idToken, expiresAt: now + tokens.expiresInSeconds * 1000 };
    admin.firebaseRefreshToken = tokens.refreshToken;
    admin.idToken = idToken;
  }
  const access = await exchange(ctx, idToken.token);
  const updated: StoredAdmin = { ...admin, apiAccessToken: { ...access, baseUrl: ctx.baseUrl } };
  ctx.store.saveAdmin(updated);
  return access.token;
}

interface TestPlayerAnswer {
  uid: string;
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  profile: { nickname: string };
}

/** `POST /api/games/chess/admin/players`: creates or reuses the test player and caches fresh tokens. */
export async function provisionPlayer(
  ctx: Ctx,
  handle: string,
  nickname?: string,
): Promise<StoredPlayer> {
  const answer = (await requestJson(
    ctx,
    `${ctx.baseUrl}/api/games/chess/admin/players`,
    "POST /admin/players",
    {
      method: "POST",
      token: await adminAccessToken(ctx),
      body: { handle, ...(nickname ? { nickname } : {}) },
    },
  )) as unknown as TestPlayerAnswer;
  const player: StoredPlayer = {
    handle,
    uid: answer.uid,
    nickname: answer.profile.nickname,
    baseUrl: ctx.baseUrl,
    accessToken: { token: answer.accessToken, expiresAt: ctx.now() + answer.expiresIn * 1000 },
    refreshToken: answer.refreshToken,
    createdAt: ctx.store.player(handle)?.createdAt ?? new Date(ctx.now()).toISOString(),
  };
  ctx.store.savePlayer(player);
  return player;
}

/**
 * A valid access token for a cached test player: cached -> `/api/auth/refresh`
 * (rotates the refresh token) -> re-provision through the admin endpoint.
 * `force` skips the cached token (after a 401).
 */
export async function playerAccessToken(ctx: Ctx, handle: string, force = false): Promise<string> {
  const player = ctx.store.player(handle);
  if (!player || player.baseUrl !== ctx.baseUrl)
    return (await provisionPlayer(ctx, handle)).accessToken.token;
  if (!force && valid(player.accessToken, ctx.now())) return player.accessToken.token;
  try {
    const json = (await requestJson(
      ctx,
      `${ctx.baseUrl}/api/auth/refresh`,
      "POST /api/auth/refresh",
      {
        method: "POST",
        body: { refreshToken: player.refreshToken },
      },
    )) as { accessToken: string; refreshToken: string; expiresIn: number };
    ctx.store.savePlayer({
      ...player,
      accessToken: { token: json.accessToken, expiresAt: ctx.now() + json.expiresIn * 1000 },
      refreshToken: json.refreshToken,
    });
    return json.accessToken;
  } catch {
    return (await provisionPlayer(ctx, handle, player.nickname)).accessToken.token;
  }
}
