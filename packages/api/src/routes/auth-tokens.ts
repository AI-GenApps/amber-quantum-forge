import { and, auth, authRefreshTokens, db, eq, gt, isNull, users } from "@repo/db";
import { Hono } from "hono";
import { verifyIdToken } from "../firebase/admin";
import {
  isPlaceholderEmail,
  publicEmail,
  TEST_PLAYER_UID_PREFIX,
  upsertUserForFirebaseIdentity,
} from "../lib/identity";
import {
  generateRefreshToken,
  hashRefreshToken,
  signAccessToken,
  verifyAccessToken,
} from "../lib/jwt";
import { isPlatformAdminUid } from "../lib/platform-admin";

const authTokenRoutes = new Hono();

const REFRESH_TOKEN_TTL_MS = 60 * 24 * 60 * 60 * 1000;
const BOUND_REFRESH_TOKEN_PREFIX = "rt1";

/**
 * Refresh tokens are bound to the exact `auth` row (i.e. Firebase uid) they
 * were issued for: `rt1.<authId>.<random hex>`. Only the sha256 of the whole
 * string is stored, so the embedded id cannot be altered without the hash
 * lookup failing.
 */
function boundRefreshToken(authId: number): string {
  return `${BOUND_REFRESH_TOKEN_PREFIX}.${authId}.${generateRefreshToken()}`;
}

function boundAuthId(rawToken: string): number | null {
  const parts = rawToken.split(".");
  if (parts.length !== 3 || parts[0] !== BOUND_REFRESH_TOKEN_PREFIX) return null;
  const id = Number(parts[1]);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

/**
 * The `auth` row a (hash-verified) refresh token may mint an access token
 * for. Bound tokens resolve only to their own row, and only while it still
 * belongs to the token's user. Legacy unbound tokens resolve only when the
 * user is a real-email row with exactly one linked uid; a legacy token on
 * the old shared email-less row (or any ambiguous user) resolves to nothing.
 */
async function resolveRefreshAuthRecord(
  rawToken: string,
  userRecord: typeof users.$inferSelect,
): Promise<typeof auth.$inferSelect | null> {
  const authId = boundAuthId(rawToken);
  if (authId !== null) {
    const rows = await db.select().from(auth).where(eq(auth.id, authId)).limit(1);
    const row = rows[0] ?? null;
    return row && row.userId === userRecord.id ? row : null;
  }
  if (isPlaceholderEmail(userRecord.email)) return null;
  const rows = await db.select().from(auth).where(eq(auth.userId, userRecord.id)).limit(2);
  return rows.length === 1 ? rows[0] : null;
}

export interface ApiSessionInput {
  userId: number;
  authId: number;
  uid: string;
  email: string | null;
  emailVerified: boolean;
  provider: string;
  admin: boolean;
}

/**
 * Stores a fresh bound refresh token for `authId` and signs the matching API
 * access token. Shared by `/exchange` (a verified Firebase ID token) and the
 * admin-only chess test-player endpoint (no Firebase identity).
 */
export async function issueApiSession(input: ApiSessionInput): Promise<{
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  tokenType: "Bearer";
}> {
  const rawToken = boundRefreshToken(input.authId);
  const tokenHash = hashRefreshToken(rawToken);
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS);
  await db.insert(authRefreshTokens).values({ userId: input.userId, tokenHash, expiresAt });
  const accessToken = await signAccessToken({
    sub: input.uid,
    uid: input.uid,
    email: input.email,
    emailVerified: input.emailVerified,
    provider: input.provider,
    admin: input.admin,
  });
  return { accessToken, refreshToken: rawToken, expiresIn: 21600, tokenType: "Bearer" };
}

authTokenRoutes.post("/exchange", async (c) => {
  let body: { idToken?: unknown };
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON body" }, 400);
  }
  const { idToken } = body;
  if (!idToken || typeof idToken !== "string") {
    return c.json({ error: "idToken is required" }, 400);
  }
  let decoded: Awaited<ReturnType<typeof verifyIdToken>>;
  try {
    decoded = await verifyIdToken(idToken);
  } catch {
    return c.json({ error: "Invalid or expired Firebase ID token" }, 401);
  }
  const uid = decoded.uid;
  if (uid.startsWith(TEST_PLAYER_UID_PREFIX)) {
    return c.json({ error: "Invalid or expired Firebase ID token" }, 401);
  }
  const provider = decoded.firebase?.sign_in_provider || "unknown";
  // Platform admin comes ONLY from the verified Firebase `admin` claim.
  const admin = (decoded as { admin?: unknown }).admin === true;
  const { user: userRecord, authRecord } = await upsertUserForFirebaseIdentity({
    uid,
    email: decoded.email || null,
    emailVerified: decoded.email_verified === true,
    provider,
    name: decoded.name || null,
    picture: decoded.picture || null,
    admin,
  });
  const email = publicEmail(decoded.email);
  const session = await issueApiSession({
    userId: userRecord.id,
    authId: authRecord.id,
    uid,
    email,
    emailVerified: email !== null && (decoded.email_verified || false),
    provider,
    admin,
  });
  return c.json({
    ...session,
    user: {
      uid,
      email,
      displayName: decoded.name || null,
      photoURL: decoded.picture || null,
    },
  });
});

authTokenRoutes.post("/refresh", async (c) => {
  let body: { refreshToken?: unknown };
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON body" }, 400);
  }
  const { refreshToken } = body;
  if (!refreshToken || typeof refreshToken !== "string") {
    return c.json({ error: "refreshToken is required" }, 400);
  }
  const hash = hashRefreshToken(refreshToken);
  const tokenRows = await db
    .select()
    .from(authRefreshTokens)
    .where(
      and(
        eq(authRefreshTokens.tokenHash, hash),
        isNull(authRefreshTokens.revokedAt),
        gt(authRefreshTokens.expiresAt, new Date()),
      ),
    )
    .limit(1);
  const tokenRow = tokenRows[0] ?? null;
  if (!tokenRow) {
    return c.json({ error: "Invalid or expired refresh token" }, 401);
  }
  const userResults = await db.select().from(users).where(eq(users.id, tokenRow.userId)).limit(1);
  const userRecord = userResults[0] ?? null;
  const authRecord = userRecord ? await resolveRefreshAuthRecord(refreshToken, userRecord) : null;
  if (!userRecord || !authRecord) {
    // Unbindable (legacy token on the shared email-less row, or the identity
    // moved): revoke it so the client falls back to a fresh /exchange.
    await db
      .update(authRefreshTokens)
      .set({ revokedAt: new Date(), updatedAt: new Date() })
      .where(eq(authRefreshTokens.id, tokenRow.id));
    return c.json({ error: "Invalid or expired refresh token" }, 401);
  }
  const newRawToken = boundRefreshToken(authRecord.id);
  const newHash = hashRefreshToken(newRawToken);
  const newExpiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS);
  // Conditional on the presented hash so two concurrent refreshes of the same
  // token cannot both rotate it: the loser sees 0 rows and gets 401.
  const rotated = await db
    .update(authRefreshTokens)
    .set({
      tokenHash: newHash,
      rotatedAt: new Date(),
      expiresAt: newExpiresAt,
      updatedAt: new Date(),
    })
    .where(and(eq(authRefreshTokens.id, tokenRow.id), eq(authRefreshTokens.tokenHash, hash)))
    .returning({ id: authRefreshTokens.id });
  if (rotated.length === 0) {
    return c.json({ error: "Invalid or expired refresh token" }, 401);
  }
  const email = publicEmail(userRecord.email);
  const accessToken = await signAccessToken({
    sub: authRecord.firebaseUid,
    uid: authRecord.firebaseUid,
    email,
    emailVerified: email !== null,
    provider: authRecord.provider || "unknown",
    // Re-derived per uid from live Firebase claims: `users.is_admin` may be
    // shared by several uids on one real-email row.
    admin: await isPlatformAdminUid(authRecord.firebaseUid),
  });
  return c.json({ accessToken, refreshToken: newRawToken, expiresIn: 21600, tokenType: "Bearer" });
});

authTokenRoutes.post("/revoke", async (c) => {
  let body: { refreshToken?: unknown };
  try {
    body = await c.req.json();
  } catch {
    return c.json({ success: true });
  }
  const { refreshToken } = body;
  if (!refreshToken || typeof refreshToken !== "string") {
    return c.json({ success: true });
  }
  const hash = hashRefreshToken(refreshToken);
  await db
    .update(authRefreshTokens)
    .set({ revokedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(authRefreshTokens.tokenHash, hash), isNull(authRefreshTokens.revokedAt)));
  return c.json({ success: true });
});

export { authTokenRoutes };

export async function verifyApiToken(
  authHeader: string | undefined,
): Promise<{ ok: true; payload: Awaited<ReturnType<typeof verifyAccessToken>> } | { ok: false }> {
  if (!authHeader?.startsWith("Bearer ")) return { ok: false };
  try {
    const payload = await verifyAccessToken(authHeader.substring(7));
    return { ok: true, payload };
  } catch {
    return { ok: false };
  }
}
