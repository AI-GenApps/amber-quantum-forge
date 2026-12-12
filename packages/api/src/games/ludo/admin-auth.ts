/// Admin authorization for the DEBUG/STAGING-ONLY Ludo admin routes
/// (`admin-routes.ts`). A caller may use them when their Firebase user carries
/// the narrowly scoped custom claim `ludo_debug_admin === true`
/// (`LUDO_DEBUG_ADMIN_CLAIM`, set by `bun run ludo:admin -- admin bootstrap`).
/// That claim grants nothing else: it is never copied into the API access
/// token, so `requireAdmin`, `PUT /api/config/:key` and web `/admin` ignore it.
///
/// Platform admins are a superset and may also use these routes: a uid in the
/// `ADMIN_UIDS` env allowlist (comma-separated, the same format the web admin
/// session uses — see `apps/web/lib/admin-session.ts`), or a Firebase user with
/// the platform claim `admin === true`. Debug tooling must never SET `admin`.
///
/// Claims are read live with firebase-admin's `getUser` — not from the API
/// access token, which can be up to six hours stale — and cached for at most
/// `LUDO_ADMIN_CLAIM_CACHE_TTL_MS` (60s) per uid. Any failure (Firebase
/// unconfigured, network error, unknown user) is "not an admin": the check
/// fails closed and failures are never cached.
import admin, { getFirestore, hasFirebaseAdminConfig } from "../../firebase/admin";

/** Firebase custom claim that authorizes ONLY the Ludo debug admin routes. */
export const LUDO_DEBUG_ADMIN_CLAIM = "ludo_debug_admin";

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
  /** Scoped custom claim that qualifies (besides platform admin). Defaults to the Ludo one. */
  claim?: string;
  lookupClaims?: (uid: string) => Promise<Record<string, unknown> | null>;
  now?: () => number;
  ttlMs?: number;
}

export class FirebaseClaimAdminAuthorizer implements LudoAdminAuthorizer {
  private readonly cache = new Map<string, { admin: boolean; expiresAt: number }>();
  private readonly lookupClaims: (uid: string) => Promise<Record<string, unknown> | null>;
  private readonly now: () => number;
  private readonly ttlMs: number;
  private readonly claim: string;

  constructor(options: FirebaseClaimAuthorizerOptions = {}) {
    this.lookupClaims = options.lookupClaims ?? lookupFirebaseCustomClaims;
    this.now = options.now ?? Date.now;
    this.claim = options.claim ?? LUDO_DEBUG_ADMIN_CLAIM;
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

    const isAdmin = claims[this.claim] === true || claims.admin === true;
    if (this.cache.size >= MAX_CACHE_ENTRIES) this.cache.clear();
    this.cache.set(uid, { admin: isAdmin, expiresAt: this.now() + this.ttlMs });
    return isAdmin;
  }
}
