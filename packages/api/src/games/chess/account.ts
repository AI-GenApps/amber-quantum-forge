/// Account helpers for chess: the `account.kind` shown to the client and the platform half
/// of in-app account deletion (App Store guideline 5.1.1(v)). The chess half lives in
/// `ChessService.deleteAccount`.
import { and, auth, authRefreshTokens, db, eq, isNull, ne, users } from "@repo/db";
import { getFirebaseAuth } from "../../firebase/admin";
import { TEST_PLAYER_UID_PREFIX } from "../../lib/identity";
import type { ChessAccountKind } from "./contracts";

/**
 * Maps the API access token's `provider` claim (Firebase `sign_in_provider`, stored on the
 * `auth` row at `/api/auth/exchange`) to the kind the client labels the profile with.
 * Admin-minted test players (`chess-test:` uids, provider `chess-test`) and any other
 * provider, such as `password`, are `other`.
 */
export function accountKindFor(uid: string, provider: string | null | undefined): ChessAccountKind {
  if (uid.startsWith(TEST_PLAYER_UID_PREFIX)) return "other";
  switch (provider) {
    case "anonymous":
      return "guest";
    case "apple.com":
      return "apple";
    case "google.com":
      return "google";
    default:
      return "other";
  }
}

/** Removes everything the platform keeps for one identity; idempotent. */
export type ChessIdentityRemover = (uid: string) => Promise<void>;

/**
 * Revokes every refresh token of the uid's user, removes the uid's `auth` row and, when no
 * other identity is linked to that `users` row, the row itself (which cascades to its refresh
 * tokens, device registrations and AI chat history). A `users` row shared with another uid
 * (one real email linked from two Firebase identities) is kept for that other identity. The
 * legacy shared `email = ''` row is never deleted.
 */
async function removePlatformRows(uid: string): Promise<void> {
  await db.transaction(async (tx) => {
    const [authRow] = await tx.select().from(auth).where(eq(auth.firebaseUid, uid)).limit(1);
    if (!authRow) return;
    const now = new Date();
    await tx
      .update(authRefreshTokens)
      .set({ revokedAt: now, updatedAt: now })
      .where(
        and(eq(authRefreshTokens.userId, authRow.userId), isNull(authRefreshTokens.revokedAt)),
      );
    await tx.delete(auth).where(eq(auth.id, authRow.id));
    const others = await tx
      .select({ id: auth.id })
      .from(auth)
      .where(and(eq(auth.userId, authRow.userId), ne(auth.id, authRow.id)))
      .limit(1);
    if (others.length > 0) return;
    const [user] = await tx.select().from(users).where(eq(users.id, authRow.userId)).limit(1);
    if (user && user.email !== "") await tx.delete(users).where(eq(users.id, user.id));
  });
}

async function deleteFirebaseUser(uid: string): Promise<void> {
  try {
    await getFirebaseAuth().deleteUser(uid);
  } catch (error) {
    if ((error as { code?: unknown }).code === "auth/user-not-found") return;
    throw error;
  }
}

/** Production remover: platform rows, then the Firebase user (never for test players). */
export const removeChessIdentity: ChessIdentityRemover = async (uid) => {
  await removePlatformRows(uid);
  if (!uid.startsWith(TEST_PLAYER_UID_PREFIX)) await deleteFirebaseUser(uid);
};
