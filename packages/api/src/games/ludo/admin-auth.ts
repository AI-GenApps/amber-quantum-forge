/// Admin authorization for the DEBUG/STAGING-ONLY Ludo admin routes
/// (`admin-routes.ts`). A caller is an admin when their uid is in the
/// `ADMIN_UIDS` env allowlist (comma-separated, the same format the web
/// admin session uses — see `apps/web/lib/admin-session.ts`), or their
/// Firebase user carries the custom claim `admin === true` (granted via
/// `bun --cwd packages/api run grant-admin <uid>`).
///
/// The claim is read live with firebase-admin's `getUser` — not from the
/// `admin` field of the API access token, which can be up to six hours stale —
/// and cached for at most `LUDO_ADMIN_CLAIM_CACHE_TTL_MS` (60s) per uid. Any
/// failure (Firebase unconfigured, network error, unknown user) is "not an
/// admin": the check fails closed and failures are never cached.
import admin, { getFirestore, hasFirebaseAdminConfig } from "../../firebase/admin";

/** Upper bound on how long an admin-claim lookup is reused. */
export const LUDO_ADMIN_CLAIM_CACHE_TTL_MS = 60_000;

const MAX_CACHE_ENTRIES = 256;

export interface LudoAdminAuthorizer {
  isAdmin(uid: string): Promise<boolean>;
}

/** Whether `uid` is in the `ADMIN_UIDS` allowlist (read at call time). */
export function isAllowlistedAdminUid(uid: string): boolean {
  return (process.env.ADMIN_UIDS ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .includes(uid);
}

/** Reads a Firebase user's custom claims; `null` when they cannot be read. */
async function lookupFirebaseCustomClaims(uid: string): Promise<Record<string, unknown> | null> {
  if (!hasFirebaseAdminConfig()) return null;
  // `getFirestore()` lazily initializes the shared Admin SDK app from the
  // same credential env vars; the Auth client is then available on it.
  if (!admin.apps.length) getFirestore();
  const record = await admin.auth().getUser(uid);
  return (record.customClaims ?? {}) as Record<string, unknown>;
}

export interface FirebaseClaimAuthorizerOptions {
  lookupClaims?: (uid: string) => Promise<Record<string, unknown> | null>;
  now?: () => number;
  ttlMs?: number;
}

export class FirebaseClaimAdminAuthorizer implements LudoAdminAuthorizer {
  private readonly cache = new Map<string, { admin: boolean; expiresAt: number }>();
  private readonly lookupClaims: (uid: string) => Promise<Record<string, unknown> | null>;
  private readonly now: () => number;
  private readonly ttlMs: number;

  constructor(options: FirebaseClaimAuthorizerOptions = {}) {
    this.lookupClaims = options.lookupClaims ?? lookupFirebaseCustomClaims;
    this.now = options.now ?? Date.now;
    this.ttlMs = Math.min(
      options.ttlMs ?? LUDO_ADMIN_CLAIM_CACHE_TTL_MS,
      LUDO_ADMIN_CLAIM_CACHE_TTL_MS,
    );
  }

  async isAdmin(uid: string): Promise<boolean> {
    if (!uid) return false;
    if (isAllowlistedAdminUid(uid)) return true;

    const cached = this.cache.get(uid);
    if (cached && cached.expiresAt > this.now()) return cached.admin;

    let claims: Record<string, unknown> | null;
    try {
      claims = await this.lookupClaims(uid);
    } catch {
      console.warn(JSON.stringify({ event: "ludo_admin_claim_lookup_failed" }));
      return false;
    }
    if (!claims) return false;

    const isAdmin = claims.admin === true;
    if (this.cache.size >= MAX_CACHE_ENTRIES) this.cache.clear();
    this.cache.set(uid, { admin: isAdmin, expiresAt: this.now() + this.ttlMs });
    return isAdmin;
  }
}
