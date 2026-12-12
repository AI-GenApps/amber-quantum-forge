import { auth, db, eq, users } from "@repo/db";

/**
 * Firebase identity -> `users` row mapping.
 *
 * Every Firebase uid gets its own `users` row. `users.email` is
 * `NOT NULL UNIQUE`, so a Firebase user without an email (anonymous sign-in,
 * phone, some Apple relays) is given a synthetic, never-deliverable address
 * derived from its uid (RFC 2606 `.invalid` TLD). Lookups always go through
 * `auth.firebase_uid` first; email is only a fallback for linking a brand-new
 * Firebase uid onto an existing real-email row.
 *
 * Legacy data: before this module existed every email-less Firebase user was
 * collapsed onto ONE `users` row with `email = ''`. That row is never returned
 * to a caller as "their" user: `findUserForFirebaseUid` treats it as missing
 * and `upsertUserForFirebaseIdentity` moves the uid's `auth` row onto a fresh
 * per-uid row the next time that uid exchanges a Firebase ID token.
 */

export type UserRecord = typeof users.$inferSelect;
export type AuthRecord = typeof auth.$inferSelect;

/**
 * Reserved uid namespace of admin-minted chess test players
 * (`games/chess/admin-routes.ts`). `/api/auth/exchange` refuses Firebase uids
 * in it, so a real Firebase identity can never collide with a test player.
 */
export const TEST_PLAYER_UID_PREFIX = "chess-test:";

const SYNTHETIC_EMAIL_DOMAIN = "@firebase-uid.invalid";

/** The placeholder email stored for an email-less Firebase uid. */
export function syntheticEmailForUid(uid: string): string {
  return `${uid}${SYNTHETIC_EMAIL_DOMAIN}`;
}

/** True for the legacy shared `''` row's email and for synthetic emails. */
export function isPlaceholderEmail(email: string | null | undefined): boolean {
  return !email || email.endsWith(SYNTHETIC_EMAIL_DOMAIN);
}

/** The email to expose in API tokens / responses (`null` for placeholders). */
export function publicEmail(email: string | null | undefined): string | null {
  return isPlaceholderEmail(email) ? null : (email as string);
}

/** The legacy shared row every email-less uid used to collapse onto. */
function isLegacySharedRow(user: UserRecord): boolean {
  return user.email === "";
}

async function findAuthByUid(uid: string): Promise<AuthRecord | null> {
  const rows = await db.select().from(auth).where(eq(auth.firebaseUid, uid)).limit(1);
  return rows[0] ?? null;
}

async function findUserById(id: number): Promise<UserRecord | null> {
  const rows = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return rows[0] ?? null;
}

async function findUserByEmail(email: string): Promise<UserRecord | null> {
  const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
  return rows[0] ?? null;
}

/** Inserts a users row, tolerating a concurrent insert of the same email. */
async function insertUser(values: typeof users.$inferInsert): Promise<UserRecord> {
  const [created] = await db.insert(users).values(values).onConflictDoNothing().returning();
  if (created) return created;
  const existing = await findUserByEmail(values.email);
  if (!existing) throw new Error("Failed to create user record");
  return existing;
}

/**
 * Read-only resolution of the `users` row for an authenticated API caller.
 * Never returns the legacy shared `''` row.
 */
export async function findUserForFirebaseUid(
  uid: string,
  email: string | null | undefined,
  emailVerified: boolean,
): Promise<UserRecord | null> {
  const authRecord = await findAuthByUid(uid);
  if (authRecord) {
    const user = await findUserById(authRecord.userId);
    if (user && !isLegacySharedRow(user)) return user;
    return null;
  }
  // Fallback by email only for a Firebase-verified address (never link an
  // unverified claim of someone else's email).
  if (emailVerified && !isPlaceholderEmail(email)) return findUserByEmail(email as string);
  return null;
}

/** Postgres unique_violation (23505), possibly wrapped by the driver/ORM. */
function isUniqueViolation(error: unknown): boolean {
  for (let e: unknown = error, depth = 0; e && depth < 4; depth++) {
    if (typeof e === "object" && (e as { code?: unknown }).code === "23505") return true;
    e = typeof e === "object" ? (e as { cause?: unknown }).cause : undefined;
  }
  return false;
}

export interface FirebaseIdentityInput {
  uid: string;
  email: string | null;
  /**
   * Firebase's `email_verified`. An unverified email is treated as absent:
   * the uid gets a synthetic email, never links onto (or upgrades into) the
   * row owning that address — otherwise an attacker could pre-claim a
   * victim's email and have the victim's later sign-in land on their row.
   */
  emailVerified: boolean;
  provider: string;
  name?: string | null;
  picture?: string | null;
  /**
   * Platform admin flag from the verified Firebase claim; omit to leave as-is.
   * Informational only: access tokens never read `users.is_admin` (several
   * uids can share one real-email row), see `routes/auth-tokens.ts`.
   */
  admin?: boolean;
}

/**
 * Finds or creates the `users` + `auth` rows for exactly this Firebase uid
 * and returns both. Lookup is by `auth.firebase_uid` first, so two different
 * uids can never resolve to the same email-less row.
 */
export async function upsertUserForFirebaseIdentity(
  input: FirebaseIdentityInput,
): Promise<{ user: UserRecord; authRecord: AuthRecord }> {
  const { uid, provider, admin } = input;
  const realEmail =
    input.emailVerified && !isPlaceholderEmail(input.email) ? (input.email as string) : null;

  const existingAuth = await findAuthByUid(uid);
  let user: UserRecord | null = existingAuth ? await findUserById(existingAuth.userId) : null;
  if (user && isLegacySharedRow(user)) user = null; // detach from the legacy shared row

  if (!user && realEmail) {
    // A uid with a verified real email links onto the row that owns that
    // email (pre-existing behaviour, e.g. Google + Apple with one address).
    user = await findUserByEmail(realEmail);
  }

  if (!user) {
    // Email-less uids get their own synthetic email, unique per uid.
    user = await insertUser({
      name: input.name || realEmail?.split("@")[0] || "User",
      email: realEmail ?? syntheticEmailForUid(uid),
      profilePictureUrl: input.picture || null,
      isAdmin: admin ?? false,
    });
  } else {
    const updates: Partial<typeof users.$inferInsert> = { updatedAt: new Date() };
    if (input.name) updates.name = input.name;
    if (input.picture) updates.profilePictureUrl = input.picture;
    if (admin !== undefined) updates.isAdmin = admin;
    // Upgrade a synthetic email once the uid gains a real one (e.g. an
    // anonymous user linking Google), if no other row already owns it.
    if (realEmail && isPlaceholderEmail(user.email) && !(await findUserByEmail(realEmail))) {
      updates.email = realEmail;
    }
    let updated: UserRecord | undefined;
    try {
      [updated] = await db.update(users).set(updates).where(eq(users.id, user.id)).returning();
    } catch (error) {
      // A concurrent exchange claimed the email between our check and the
      // update: keep the synthetic email rather than failing the exchange.
      if (!updates.email || !isUniqueViolation(error)) throw error;
      delete updates.email;
      [updated] = await db.update(users).set(updates).where(eq(users.id, user.id)).returning();
    }
    user = updated ?? user;
  }

  let authRecord: AuthRecord;
  if (!existingAuth) {
    const [created] = await db
      .insert(auth)
      .values({ userId: user.id, firebaseUid: uid, provider })
      .onConflictDoNothing()
      .returning();
    const resolved = created ?? (await findAuthByUid(uid));
    if (!resolved) throw new Error("Failed to create auth record");
    authRecord = resolved;
    if (resolved.userId !== user.id) {
      // Lost a race with a concurrent exchange for the same uid: use its row.
      user = (await findUserById(resolved.userId)) ?? user;
    }
  } else {
    const [updated] = await db
      .update(auth)
      .set({ userId: user.id, provider, updatedAt: new Date() })
      .where(eq(auth.id, existingAuth.id))
      .returning();
    authRecord = updated ?? { ...existingAuth, userId: user.id, provider };
  }
  return { user, authRecord };
}
