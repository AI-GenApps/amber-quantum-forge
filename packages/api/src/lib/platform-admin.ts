import { getFirebaseAuth, hasFirebaseAdminConfig } from "../firebase/admin";

/**
 * Per-uid platform admin check for `POST /api/auth/refresh`.
 *
 * The refresh path must not read `users.is_admin`: several Firebase uids can
 * share one real-email `users` row, so that column reflects whichever uid
 * exchanged last. Instead the uid's live Firebase custom claims are read and
 * ONLY `admin === true` counts — the same claim `/exchange` trusts from the
 * verified ID token. `ludo_debug_admin` and `ADMIN_UIDS` are deliberately not
 * honoured here (they never reached access tokens before either).
 *
 * Fails closed: any lookup failure (Firebase unconfigured, network/DNS error,
 * unknown uid) yields `false` and is not cached. Successful lookups are
 * cached for at most 60s per uid.
 */

export const PLATFORM_ADMIN_CACHE_TTL_MS = 60_000;
const MAX_CACHE_ENTRIES = 512;

export type ClaimsLookup = (uid: string) => Promise<Record<string, unknown> | null>;

async function lookupFirebaseCustomClaims(uid: string): Promise<Record<string, unknown> | null> {
  if (!hasFirebaseAdminConfig()) return null;
  const record = await getFirebaseAuth().getUser(uid);
  return (record.customClaims ?? {}) as Record<string, unknown>;
}

export interface PlatformAdminReaderOptions {
  lookupClaims?: ClaimsLookup;
  now?: () => number;
  ttlMs?: number;
}

export function createPlatformAdminReader(
  options: PlatformAdminReaderOptions = {},
): (uid: string) => Promise<boolean> {
  const lookupClaims = options.lookupClaims ?? lookupFirebaseCustomClaims;
  const now = options.now ?? Date.now;
  const ttlMs = Math.min(options.ttlMs ?? PLATFORM_ADMIN_CACHE_TTL_MS, PLATFORM_ADMIN_CACHE_TTL_MS);
  const cache = new Map<string, { admin: boolean; expiresAt: number }>();

  return async (uid: string): Promise<boolean> => {
    if (!uid) return false;
    const cached = cache.get(uid);
    if (cached && cached.expiresAt > now()) return cached.admin;
    let claims: Record<string, unknown> | null;
    try {
      claims = await lookupClaims(uid);
    } catch {
      console.warn(JSON.stringify({ event: "platform_admin_claim_lookup_failed" }));
      return false;
    }
    if (!claims) return false;
    const admin = claims.admin === true;
    if (cache.size >= MAX_CACHE_ENTRIES) cache.clear();
    cache.set(uid, { admin, expiresAt: now() + ttlMs });
    return admin;
  };
}

/** Process-wide reader used by the refresh route. */
export const isPlatformAdminUid = createPlatformAdminReader();
