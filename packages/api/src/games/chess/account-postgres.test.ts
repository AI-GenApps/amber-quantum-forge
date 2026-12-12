import { auth, authRefreshTokens, db, eq, users } from "@repo/db";
import { describe, expect, it, vi } from "vitest";

const deleteUser = vi.fn(async (_uid: string) => undefined);
const getUser = vi.fn(async (_uid: string) => ({ providerData: [] as unknown[] }));
vi.mock("../../firebase/admin", () => ({ getFirebaseAuth: () => ({ deleteUser, getUser }) }));

/**
 * Platform half of account deletion against an isolated PostgreSQL database with the
 * migrations applied. Skipped unless CHESS_TEST_DATABASE_URL is set (never a shared or
 * remote database). The Firebase Admin SDK is replaced by a spy.
 */
const url = process.env.CHESS_TEST_DATABASE_URL;
if (url) process.env.DATABASE_URL = url;
const suite = describe.skipIf(!url);

const suffix = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

async function seed(uid: string, email: string, provider: string) {
  const [user] = await db.insert(users).values({ name: "Test", email }).returning();
  if (!user) throw new Error("user insert failed");
  const [authRow] = await db
    .insert(auth)
    .values({ userId: user.id, firebaseUid: uid, provider })
    .returning();
  if (!authRow) throw new Error("auth insert failed");
  await db.insert(authRefreshTokens).values({
    userId: user.id,
    tokenHash: `hash-${uid}`,
    expiresAt: new Date(Date.now() + 60_000),
  });
  return { user, authRow };
}

suite("removeChessIdentity on PostgreSQL", () => {
  it("deletes the rows that only exist for the identity and the Firebase user", async () => {
    const { removeChessIdentity } = await import("./account");
    deleteUser.mockClear();
    const uid = `fb-${suffix()}`;
    const { user } = await seed(uid, `${uid}@firebase-uid.invalid`, "anonymous");
    await removeChessIdentity(uid);
    await removeChessIdentity(uid);
    expect(await db.select().from(users).where(eq(users.id, user.id))).toEqual([]);
    expect(await db.select().from(auth).where(eq(auth.firebaseUid, uid))).toEqual([]);
    expect(
      await db.select().from(authRefreshTokens).where(eq(authRefreshTokens.userId, user.id)),
    ).toEqual([]);
    expect(deleteUser).toHaveBeenCalledWith(uid);
  });

  it("keeps a users row still used by another identity but revokes its refresh tokens", async () => {
    const { removeChessIdentity } = await import("./account");
    const id = suffix();
    const { user } = await seed(`fb-a-${id}`, `shared-${id}@example.com`, "google.com");
    await db
      .insert(auth)
      .values({ userId: user.id, firebaseUid: `fb-b-${id}`, provider: "apple.com" });
    await removeChessIdentity(`fb-a-${id}`);
    expect(await db.select().from(users).where(eq(users.id, user.id))).toHaveLength(1);
    expect(await db.select().from(auth).where(eq(auth.userId, user.id))).toHaveLength(1);
    const tokens = await db
      .select()
      .from(authRefreshTokens)
      .where(eq(authRefreshTokens.userId, user.id));
    expect(tokens.every((t) => t.revokedAt !== null)).toBe(true);
    await db.delete(users).where(eq(users.id, user.id));
  });

  it("tolerates a missing Firebase user and skips Firebase for test players", async () => {
    const { removeChessIdentity } = await import("./account");
    deleteUser.mockClear();
    deleteUser.mockRejectedValueOnce(
      Object.assign(new Error("gone"), { code: "auth/user-not-found" }),
    );
    await removeChessIdentity(`nobody-${suffix()}`);
    deleteUser.mockClear();
    const uid = `chess-test:bot-${suffix()}`;
    await seed(uid, `${uid}@firebase-uid.invalid`, "chess-test");
    await removeChessIdentity(uid);
    expect(deleteUser).not.toHaveBeenCalled();
    expect(await db.select().from(auth).where(eq(auth.firebaseUid, uid))).toEqual([]);
  });

  it("keeps a shared Apple or Google login and its platform rows", async () => {
    const { removeChessIdentity } = await import("./account");
    deleteUser.mockClear();
    const uid = `fb-linked-${suffix()}`;
    const { user } = await seed(uid, `${uid}@example.com`, "apple.com");
    getUser.mockResolvedValueOnce({ providerData: [{ providerId: "apple.com" }] });
    await removeChessIdentity(uid);
    expect(deleteUser).not.toHaveBeenCalled();
    expect(await db.select().from(auth).where(eq(auth.firebaseUid, uid))).toHaveLength(1);
    await db.delete(users).where(eq(users.id, user.id));
  });

  it("surfaces other Firebase failures", async () => {
    const { removeChessIdentity } = await import("./account");
    deleteUser.mockRejectedValueOnce(new Error("quota"));
    await expect(removeChessIdentity(`x-${suffix()}`)).rejects.toThrow("quota");
  });
});
