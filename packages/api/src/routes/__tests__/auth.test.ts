import { Hono } from "hono";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../firebase/admin", () => ({
  verifyIdToken: vi.fn(),
  default: {},
}));

// Refresh re-derives platform admin per uid from live Firebase claims; the
// fake reports `admin: true` only for uids in this set (no network in tests).
const platformAdminUids = vi.hoisted(() => new Set<string>());
vi.mock("../../lib/platform-admin", () => ({
  isPlatformAdminUid: vi.fn(async (uid: string) => platformAdminUids.has(uid)),
}));

// A small stateful in-memory fake for @repo/db, used only by the
// exchange -> refresh identity regression tests below. Column references on
// the mocked tables are plain strings ("users.email", "auth.firebaseUid",
// ...) so that the `eq`/`and`/`isNull`/`gt` mocks can build filter
// descriptors the fake query builder actually evaluates, instead of the
// context-free stub used by the rest of this file's tests.
const fake = vi.hoisted(() => {
  type Row = Record<string, unknown>;

  // Column reference values match the plain object keys the route handler
  // uses when building insert/update payloads (e.g. `{ tokenHash, ... }`),
  // so the fake query builder's row lookups line up with the real code.
  const usersTable = {
    id: "id",
    email: "email",
    name: "name",
    profilePictureUrl: "profilePictureUrl",
    isAdmin: "isAdmin",
  };
  const authTable = {
    id: "id",
    userId: "userId",
    firebaseUid: "firebaseUid",
    provider: "provider",
  };
  const refreshTable = {
    id: "id",
    userId: "userId",
    tokenHash: "tokenHash",
    expiresAt: "expiresAt",
    revokedAt: "revokedAt",
    rotatedAt: "rotatedAt",
    updatedAt: "updatedAt",
  };

  const tableRows = new Map<object, Row[]>([
    [usersTable, []],
    [authTable, []],
    [refreshTable, []],
  ]);
  const nextId = new Map<object, number>([
    [usersTable, 1],
    [authTable, 1],
    [refreshTable, 1],
  ]);

  // Mirrors the real UNIQUE constraints the identity code relies on.
  const uniqueColumns = new Map<object, string>([
    [usersTable, "email"],
    [authTable, "firebaseUid"],
    [refreshTable, "tokenHash"],
  ]);

  function reset() {
    tableRows.set(usersTable, []);
    tableRows.set(authTable, []);
    tableRows.set(refreshTable, []);
    nextId.set(usersTable, 1);
    nextId.set(authTable, 1);
    nextId.set(refreshTable, 1);
  }

  type Cond =
    | { op: "eq"; field: string; value: unknown }
    | { op: "gt"; field: string; value: unknown }
    | { op: "isNull"; field: string }
    | { op: "and"; conds: Cond[] };

  function eq(field: string, value: unknown): Cond {
    return { op: "eq", field, value };
  }
  function gt(field: string, value: unknown): Cond {
    return { op: "gt", field, value };
  }
  function isNull(field: string): Cond {
    return { op: "isNull", field };
  }
  function and(...conds: Cond[]): Cond {
    return { op: "and", conds };
  }

  function matches(row: Row, cond: Cond | undefined): boolean {
    if (!cond) return true;
    switch (cond.op) {
      case "eq":
        return row[cond.field] === cond.value;
      case "gt": {
        const v = row[cond.field];
        return v instanceof Date && cond.value instanceof Date ? v > cond.value : false;
      }
      case "isNull":
        return row[cond.field] == null;
      case "and":
        return cond.conds.every((c) => matches(row, c));
      default:
        return false;
    }
  }

  class QueryBuilder implements PromiseLike<Row[]> {
    private op: "select" | "insert" | "update" | null = null;
    private table: object | null = null;
    private cond: Cond | undefined;
    private payload: Row | undefined;
    private limitN: number | undefined;
    private wantsReturning = false;
    private ignoreConflicts = false;

    select() {
      this.op = "select";
      return this;
    }
    from(table: object) {
      this.table = table;
      return this;
    }
    insert(table: object) {
      this.op = "insert";
      this.table = table;
      return this;
    }
    update(table: object) {
      this.op = "update";
      this.table = table;
      return this;
    }
    where(cond: Cond) {
      this.cond = cond;
      return this;
    }
    values(payload: Row) {
      this.payload = payload;
      return this;
    }
    set(payload: Row) {
      this.payload = payload;
      return this;
    }
    limit(n: number) {
      this.limitN = n;
      return this;
    }
    returning() {
      this.wantsReturning = true;
      return this;
    }
    onConflictDoNothing() {
      this.ignoreConflicts = true;
      return this;
    }

    private exec(): Row[] {
      if (!this.table) throw new Error("fake db: no table specified");
      const rows = tableRows.get(this.table);
      if (!rows) throw new Error("fake db: unknown table");
      if (this.op === "select") {
        const matched = rows.filter((r) => matches(r, this.cond));
        return this.limitN != null ? matched.slice(0, this.limitN) : matched;
      }
      if (this.op === "insert") {
        const uniqueField = uniqueColumns.get(this.table);
        if (uniqueField && rows.some((r) => r[uniqueField] === this.payload?.[uniqueField])) {
          if (this.ignoreConflicts) return [];
          throw new Error(`fake db: unique violation on ${uniqueField}`);
        }
        const id = nextId.get(this.table) ?? 1;
        nextId.set(this.table, id + 1);
        const row: Row = {
          id,
          createdAt: new Date(),
          updatedAt: new Date(),
          ...this.payload,
        };
        rows.push(row);
        return this.wantsReturning ? [row] : [];
      }
      if (this.op === "update") {
        const affected = rows.filter((r) => matches(r, this.cond));
        for (const row of affected) Object.assign(row, this.payload);
        return this.wantsReturning ? affected : [];
      }
      throw new Error("fake db: no operation specified");
    }

    // biome-ignore lint/suspicious/noThenProperty: intentional thenable query builder mimicking drizzle's chainable API
    then<TResult1 = Row[], TResult2 = never>(
      onfulfilled?: ((value: Row[]) => TResult1 | PromiseLike<TResult1>) | null,
      onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
    ): PromiseLike<TResult1 | TResult2> {
      return Promise.resolve(this.exec()).then(onfulfilled, onrejected);
    }
  }

  const db = {
    select: () => new QueryBuilder().select(),
    insert: (table: object) => new QueryBuilder().insert(table),
    update: (table: object) => new QueryBuilder().update(table),
  };

  const rowsOf = (table: object) => tableRows.get(table) ?? [];

  return { db, eq, and, isNull, gt, usersTable, authTable, refreshTable, reset, rowsOf };
});

vi.mock("@repo/db", () => ({
  db: fake.db,
  eq: fake.eq,
  and: fake.and,
  isNull: fake.isNull,
  gt: fake.gt,
  users: fake.usersTable,
  auth: fake.authTable,
  authRefreshTokens: fake.refreshTable,
  deviceRegistrations: {},
}));

import { verifyIdToken } from "../../firebase/admin";
import { hashRefreshToken } from "../../lib/jwt";
import { authMiddleware, requireAdmin } from "../../middleware/auth";
import { authTokenRoutes } from "../auth-tokens";

describe("POST /exchange", () => {
  it("returns 400 when idToken is missing", async () => {
    const res = await authTokenRoutes.request("/exchange", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    expect(res.status).toBe(400);
  });

  it("returns 401 when Firebase token is invalid", async () => {
    vi.mocked(verifyIdToken).mockRejectedValueOnce(new Error("invalid"));
    const res = await authTokenRoutes.request("/exchange", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: "bad-token" }),
    });
    expect(res.status).toBe(401);
  });

  it("refuses the reserved chess-test uid namespace even for a verified Firebase token", async () => {
    vi.mocked(verifyIdToken).mockResolvedValueOnce({ uid: "chess-test:bot" } as never);
    const res = await authTokenRoutes.request("/exchange", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: "forged" }),
    });
    expect(res.status).toBe(401);
  });
});

describe("POST /refresh", () => {
  it("returns 400 when refreshToken is missing", async () => {
    const res = await authTokenRoutes.request("/refresh", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    expect(res.status).toBe(400);
  });

  it("returns 401 when refresh token not found", async () => {
    const res = await authTokenRoutes.request("/refresh", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: "a".repeat(64) }),
    });
    expect(res.status).toBe(401);
  });
});

describe("POST /revoke", () => {
  it("returns 200 success even with no token", async () => {
    const res = await authTokenRoutes.request("/revoke", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { success: boolean };
    expect(body.success).toBe(true);
  });

  it("returns 200 success with any token string", async () => {
    const res = await authTokenRoutes.request("/revoke", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: "nonexistent" }),
    });
    expect(res.status).toBe(200);
  });
});

function decodeJwtPayload(token: string): Record<string, unknown> {
  const [, payloadB64] = token.split(".");
  return JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
}

describe("refresh identity regression (task 15-ludo-launch/14)", () => {
  beforeEach(() => {
    fake.reset();
    vi.mocked(verifyIdToken).mockReset();
  });

  it("mints a /refresh access token with the same sub/uid (Firebase UID) as /exchange", async () => {
    vi.mocked(verifyIdToken).mockResolvedValue({
      uid: "firebase-uid-123",
      email: "player@example.com",
      email_verified: true,
      name: "Player One",
      picture: null,
      firebase: { sign_in_provider: "google.com" },
    } as never);

    const exchangeRes = await authTokenRoutes.request("/exchange", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: "good-token" }),
    });
    expect(exchangeRes.status).toBe(200);
    const exchangeBody = (await exchangeRes.json()) as {
      accessToken: string;
      refreshToken: string;
    };
    const exchangePayload = decodeJwtPayload(exchangeBody.accessToken);
    expect(exchangePayload.sub).toBe("firebase-uid-123");
    expect(exchangePayload.uid).toBe("firebase-uid-123");

    const refreshRes = await authTokenRoutes.request("/refresh", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: exchangeBody.refreshToken }),
    });
    expect(refreshRes.status).toBe(200);
    const refreshBody = (await refreshRes.json()) as { accessToken: string };
    const refreshPayload = decodeJwtPayload(refreshBody.accessToken);

    // The bug: this used to be the user's email instead of the Firebase UID.
    expect(refreshPayload.sub).toBe(exchangePayload.sub);
    expect(refreshPayload.uid).toBe(exchangePayload.uid);
    expect(refreshPayload.sub).toBe("firebase-uid-123");
    expect(refreshPayload.sub).not.toBe("player@example.com");
  });

  it("exchanges an anonymous Firebase ID token for an API JWT with a stable sub (15-ludo-launch/23)", async () => {
    // Firebase anonymous sign-in yields a decoded token with no email and
    // `firebase.sign_in_provider: "anonymous"`. `/exchange` must treat this
    // identically to any other provider: no rejection, and `sub`/`uid` come
    // straight from the Firebase UID.
    vi.mocked(verifyIdToken).mockResolvedValue({
      uid: "anon-uid-789",
      email: undefined,
      email_verified: false,
      name: undefined,
      picture: undefined,
      firebase: { sign_in_provider: "anonymous" },
    } as never);

    const res = await authTokenRoutes.request("/exchange", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: "anon-token" }),
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { accessToken: string };
    const payload = decodeJwtPayload(body.accessToken);
    expect(payload.sub).toBe("anon-uid-789");
    expect(payload.uid).toBe("anon-uid-789");
    expect(payload.provider).toBe("anonymous");
  });

  it("keeps the same sub across a simulated Google-link of an anonymous Firebase UID (15-ludo-launch/23)", async () => {
    // Firebase's `linkWithCredential` preserves the Firebase UID: re-running
    // `/exchange` with the now-linked ID token (same `uid`, a different
    // `sign_in_provider`, and a newly-attached email) must yield an API JWT
    // with the same `sub` as the pre-link anonymous exchange.
    vi.mocked(verifyIdToken).mockResolvedValueOnce({
      uid: "linkable-uid-456",
      email: undefined,
      email_verified: false,
      name: undefined,
      picture: undefined,
      firebase: { sign_in_provider: "anonymous" },
    } as never);
    const anonRes = await authTokenRoutes.request("/exchange", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: "anon-token" }),
    });
    expect(anonRes.status).toBe(200);
    const anonPayload = decodeJwtPayload((await anonRes.json()).accessToken as string);

    vi.mocked(verifyIdToken).mockResolvedValueOnce({
      uid: "linkable-uid-456",
      email: "linked@example.com",
      email_verified: true,
      name: "Linked Player",
      picture: null,
      firebase: { sign_in_provider: "google.com" },
    } as never);
    const linkedRes = await authTokenRoutes.request("/exchange", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: "linked-token" }),
    });
    expect(linkedRes.status).toBe(200);
    const linkedPayload = decodeJwtPayload((await linkedRes.json()).accessToken as string);

    expect(linkedPayload.sub).toBe(anonPayload.sub);
    expect(linkedPayload.uid).toBe(anonPayload.uid);
    expect(linkedPayload.sub).toBe("linkable-uid-456");
    expect(linkedPayload.provider).toBe("google.com");
  });

  it("fails closed with 401 when the refresh token's user has no linked auth row", async () => {
    // Seed a refresh token pointing at a user row with no corresponding
    // `auth` row (e.g. the Firebase auth link was deleted/never created).
    const [user] = await fake.db
      .insert(fake.usersTable)
      .values({ email: "orphan@example.com", name: "Orphan", isAdmin: false })
      .returning();
    const rawToken = "b".repeat(64);
    const tokenHash = hashRefreshToken(rawToken);
    await fake.db.insert(fake.refreshTable).values({
      userId: user.id,
      tokenHash,
      expiresAt: new Date(Date.now() + 60_000),
    });

    const res = await authTokenRoutes.request("/refresh", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: rawToken }),
    });
    expect(res.status).toBe(401);
  });
});

describe("scoped ludo_debug_admin claim never grants platform admin", () => {
  beforeEach(() => {
    fake.reset();
    vi.mocked(verifyIdToken).mockReset();
  });

  it("exchange and refresh mint admin:false, and requireAdmin rejects the token", async () => {
    vi.mocked(verifyIdToken).mockResolvedValue({
      uid: "ludo-debug-uid",
      email: undefined,
      email_verified: false,
      firebase: { sign_in_provider: "anonymous" },
      ludo_debug_admin: true,
    } as never);

    const exchangeRes = await authTokenRoutes.request("/exchange", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: "debug-admin-token" }),
    });
    expect(exchangeRes.status).toBe(200);
    const exchangeBody = (await exchangeRes.json()) as {
      accessToken: string;
      refreshToken: string;
    };
    const exchangePayload = decodeJwtPayload(exchangeBody.accessToken);
    expect(exchangePayload.admin).toBe(false);
    expect(exchangePayload).not.toHaveProperty("ludo_debug_admin");

    const refreshRes = await authTokenRoutes.request("/refresh", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: exchangeBody.refreshToken }),
    });
    expect(refreshRes.status).toBe(200);
    const refreshPayload = decodeJwtPayload(
      ((await refreshRes.json()) as { accessToken: string }).accessToken,
    );
    expect(refreshPayload.admin).toBe(false);

    const guarded = new Hono();
    guarded.put("/config/:key", authMiddleware, requireAdmin, (c) => c.json({ ok: true }));
    const res = await guarded.request("/config/app-metadata", {
      method: "PUT",
      headers: { Authorization: `Bearer ${exchangeBody.accessToken}` },
    });
    expect(res.status).toBe(403);
  });
});

describe("per-uid identity for email-less Firebase users (shared '' row bug)", () => {
  beforeEach(() => {
    fake.reset();
    vi.mocked(verifyIdToken).mockReset();
  });

  function anonDecoded(uid: string, extra: Record<string, unknown> = {}) {
    return {
      uid,
      email: undefined,
      email_verified: false,
      firebase: { sign_in_provider: "anonymous" },
      ...extra,
    } as never;
  }

  async function exchange(): Promise<{ accessToken: string; refreshToken: string }> {
    const res = await authTokenRoutes.request("/exchange", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: "token" }),
    });
    expect(res.status).toBe(200);
    return (await res.json()) as { accessToken: string; refreshToken: string };
  }

  async function refresh(refreshToken: string) {
    return authTokenRoutes.request("/refresh", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    });
  }

  it("gives two distinct anonymous uids two distinct users rows", async () => {
    vi.mocked(verifyIdToken).mockResolvedValueOnce(anonDecoded("anon-A"));
    await exchange();
    vi.mocked(verifyIdToken).mockResolvedValueOnce(anonDecoded("anon-B"));
    await exchange();

    const usersRows = fake.rowsOf(fake.usersTable);
    const authRows = fake.rowsOf(fake.authTable);
    expect(usersRows).toHaveLength(2);
    expect(usersRows.some((u) => u.email === "")).toBe(false);
    const userIdA = authRows.find((a) => a.firebaseUid === "anon-A")?.userId;
    const userIdB = authRows.find((a) => a.firebaseUid === "anon-B")?.userId;
    expect(userIdA).toBeDefined();
    expect(userIdB).toBeDefined();
    expect(userIdA).not.toBe(userIdB);
  });

  it("refreshing uid A's token always yields uid A, never uid B", async () => {
    vi.mocked(verifyIdToken).mockResolvedValueOnce(anonDecoded("anon-A"));
    const a = await exchange();
    vi.mocked(verifyIdToken).mockResolvedValueOnce(anonDecoded("anon-B"));
    const b = await exchange();

    let tokenA = a.refreshToken;
    let tokenB = b.refreshToken;
    for (let i = 0; i < 3; i++) {
      const resA = await refresh(tokenA);
      const resB = await refresh(tokenB);
      expect(resA.status).toBe(200);
      expect(resB.status).toBe(200);
      const bodyA = (await resA.json()) as { accessToken: string; refreshToken: string };
      const bodyB = (await resB.json()) as { accessToken: string; refreshToken: string };
      const payloadA = decodeJwtPayload(bodyA.accessToken);
      const payloadB = decodeJwtPayload(bodyB.accessToken);
      expect(payloadA.sub).toBe("anon-A");
      expect(payloadA.uid).toBe("anon-A");
      expect(payloadA.email).toBeNull();
      expect(payloadB.sub).toBe("anon-B");
      tokenA = bodyA.refreshToken;
      tokenB = bodyB.refreshToken;
    }
  });

  it("does not leak one uid's platform admin flag into another uid's refresh", async () => {
    vi.mocked(verifyIdToken).mockResolvedValueOnce(anonDecoded("anon-A"));
    const a = await exchange();
    vi.mocked(verifyIdToken).mockResolvedValueOnce(anonDecoded("anon-admin", { admin: true }));
    await exchange();

    const res = await refresh(a.refreshToken);
    expect(res.status).toBe(200);
    const payload = decodeJwtPayload(((await res.json()) as { accessToken: string }).accessToken);
    expect(payload.sub).toBe("anon-A");
    expect(payload.admin).toBe(false);
  });

  it("rejects a legacy unbound refresh token on the old shared '' row and revokes it", async () => {
    const [shared] = await fake.db
      .insert(fake.usersTable)
      .values({ email: "", name: "User", isAdmin: false })
      .returning();
    await fake.db
      .insert(fake.authTable)
      .values({ userId: shared.id, firebaseUid: "legacy-B", provider: "anonymous" });
    const rawToken = "c".repeat(64);
    await fake.db.insert(fake.refreshTable).values({
      userId: shared.id,
      tokenHash: hashRefreshToken(rawToken),
      expiresAt: new Date(Date.now() + 60_000),
    });

    const res = await refresh(rawToken);
    expect(res.status).toBe(401);
    const tokenRow = fake.rowsOf(fake.refreshTable)[0];
    expect(tokenRow.revokedAt).toBeInstanceOf(Date);
  });

  it("moves a legacy uid off the shared '' row on its next exchange", async () => {
    const [shared] = await fake.db
      .insert(fake.usersTable)
      .values({ email: "", name: "User", isAdmin: false })
      .returning();
    await fake.db
      .insert(fake.authTable)
      .values({ userId: shared.id, firebaseUid: "legacy-A", provider: "anonymous" });
    await fake.db
      .insert(fake.authTable)
      .values({ userId: shared.id, firebaseUid: "legacy-B", provider: "anonymous" });

    vi.mocked(verifyIdToken).mockResolvedValueOnce(anonDecoded("legacy-A"));
    const a = await exchange();

    const authA = fake.rowsOf(fake.authTable).find((r) => r.firebaseUid === "legacy-A");
    expect(authA?.userId).not.toBe(shared.id);
    const sharedRow = fake.rowsOf(fake.usersTable).find((u) => u.id === shared.id);
    expect(sharedRow?.isAdmin).toBe(false);

    const res = await refresh(a.refreshToken);
    expect(res.status).toBe(200);
    const payload = decodeJwtPayload(((await res.json()) as { accessToken: string }).accessToken);
    expect(payload.sub).toBe("legacy-A");
  });

  it("rejects a bound refresh token whose embedded auth id was tampered with", async () => {
    vi.mocked(verifyIdToken).mockResolvedValueOnce(anonDecoded("anon-A"));
    const a = await exchange();
    vi.mocked(verifyIdToken).mockResolvedValueOnce(anonDecoded("anon-B"));
    const b = await exchange();
    const [, authIdB] = b.refreshToken.split(".");
    const [prefix, , random] = a.refreshToken.split(".");
    const res = await refresh(`${prefix}.${authIdB}.${random}`);
    expect(res.status).toBe(401);
  });

  it("leaves existing real-email users unaffected", async () => {
    const [existing] = await fake.db
      .insert(fake.usersTable)
      .values({ email: "player@example.com", name: "Player", isAdmin: false })
      .returning();
    await fake.db
      .insert(fake.authTable)
      .values({ userId: existing.id, firebaseUid: "google-uid", provider: "google.com" });
    // A legacy (pre-fix) refresh token for a single-uid email user still works.
    const legacyToken = "d".repeat(64);
    await fake.db.insert(fake.refreshTable).values({
      userId: existing.id,
      tokenHash: hashRefreshToken(legacyToken),
      expiresAt: new Date(Date.now() + 60_000),
    });
    const legacyRes = await refresh(legacyToken);
    expect(legacyRes.status).toBe(200);
    const legacyPayload = decodeJwtPayload(
      ((await legacyRes.json()) as { accessToken: string }).accessToken,
    );
    expect(legacyPayload.sub).toBe("google-uid");
    expect(legacyPayload.email).toBe("player@example.com");

    vi.mocked(verifyIdToken).mockResolvedValueOnce({
      uid: "google-uid",
      email: "player@example.com",
      email_verified: true,
      name: "Player",
      firebase: { sign_in_provider: "google.com" },
    } as never);
    const body = await exchange();
    expect(fake.rowsOf(fake.usersTable)).toHaveLength(1);
    expect(fake.rowsOf(fake.authTable)).toHaveLength(1);
    const payload = decodeJwtPayload(body.accessToken);
    expect(payload.sub).toBe("google-uid");
    expect(payload.email).toBe("player@example.com");
    expect(payload.emailVerified).toBe(true);
  });

  it("upgrades an anonymous uid's synthetic email when it links Google", async () => {
    vi.mocked(verifyIdToken).mockResolvedValueOnce(anonDecoded("link-uid"));
    await exchange();
    vi.mocked(verifyIdToken).mockResolvedValueOnce({
      uid: "link-uid",
      email: "linked@example.com",
      email_verified: true,
      firebase: { sign_in_provider: "google.com" },
    } as never);
    const linked = await exchange();
    expect(fake.rowsOf(fake.usersTable)).toHaveLength(1);
    expect(fake.rowsOf(fake.usersTable)[0].email).toBe("linked@example.com");
    const res = await refresh(linked.refreshToken);
    const payload = decodeJwtPayload(((await res.json()) as { accessToken: string }).accessToken);
    expect(payload.sub).toBe("link-uid");
    expect(payload.email).toBe("linked@example.com");
  });
});

describe("review round 1: admin per uid, verified-email-only linking, races", () => {
  beforeEach(() => {
    fake.reset();
    platformAdminUids.clear();
    vi.mocked(verifyIdToken).mockReset();
  });

  async function exchangeAs(decoded: Record<string, unknown>) {
    vi.mocked(verifyIdToken).mockResolvedValueOnce(decoded as never);
    const res = await authTokenRoutes.request("/exchange", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: "token" }),
    });
    expect(res.status).toBe(200);
    return (await res.json()) as { accessToken: string; refreshToken: string };
  }

  async function refreshPayload(refreshToken: string) {
    const res = await authTokenRoutes.request("/refresh", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    });
    expect(res.status).toBe(200);
    return decodeJwtPayload(((await res.json()) as { accessToken: string }).accessToken);
  }

  it("two uids on one real-email row: refreshing the non-admin uid never yields admin", async () => {
    const shared = { email: "both@example.com", email_verified: true };
    const b = await exchangeAs({
      uid: "uid-B",
      ...shared,
      firebase: { sign_in_provider: "apple.com" },
    });
    platformAdminUids.add("uid-A");
    const a = await exchangeAs({
      uid: "uid-A",
      ...shared,
      admin: true,
      firebase: { sign_in_provider: "google.com" },
    });
    // Both uids landed on the same users row (pre-existing email linking).
    expect(fake.rowsOf(fake.usersTable)).toHaveLength(1);
    expect(fake.rowsOf(fake.usersTable)[0].isAdmin).toBe(true);

    const payloadB = await refreshPayload(b.refreshToken);
    expect(payloadB.sub).toBe("uid-B");
    expect(payloadB.admin).toBe(false);

    const payloadA = await refreshPayload(a.refreshToken);
    expect(payloadA.sub).toBe("uid-A");
    expect(payloadA.admin).toBe(true);
  });

  it("an unverified email gets its own row and never links onto the owner's row", async () => {
    const victim = await exchangeAs({
      uid: "victim-uid",
      email: "victim@example.com",
      email_verified: true,
      firebase: { sign_in_provider: "google.com" },
    });
    await exchangeAs({
      uid: "attacker-uid",
      email: "victim@example.com",
      email_verified: false,
      firebase: { sign_in_provider: "password" },
    });
    const authRows = fake.rowsOf(fake.authTable);
    const victimUserId = authRows.find((r) => r.firebaseUid === "victim-uid")?.userId;
    const attackerUserId = authRows.find((r) => r.firebaseUid === "attacker-uid")?.userId;
    expect(attackerUserId).not.toBe(victimUserId);
    const attackerRow = fake.rowsOf(fake.usersTable).find((u) => u.id === attackerUserId);
    expect(attackerRow?.email).toBe("attacker-uid@firebase-uid.invalid");
    expect((await refreshPayload(victim.refreshToken)).sub).toBe("victim-uid");
  });

  it("an unverified email never upgrades an anonymous row (pre-hijack)", async () => {
    await exchangeAs({ uid: "anon-x", firebase: { sign_in_provider: "anonymous" } });
    await exchangeAs({
      uid: "anon-x",
      email: "victim@example.com",
      email_verified: false,
      firebase: { sign_in_provider: "password" },
    });
    expect(fake.rowsOf(fake.usersTable)[0].email).toBe("anon-x@firebase-uid.invalid");
    // The victim's later verified sign-in gets a row of its own.
    await exchangeAs({
      uid: "victim-uid",
      email: "victim@example.com",
      email_verified: true,
      firebase: { sign_in_provider: "google.com" },
    });
    const authRows = fake.rowsOf(fake.authTable);
    expect(authRows.find((r) => r.firebaseUid === "victim-uid")?.userId).not.toBe(
      authRows.find((r) => r.firebaseUid === "anon-x")?.userId,
    );
  });

  it("skips the email upgrade instead of failing when it loses a unique race", async () => {
    await exchangeAs({ uid: "anon-race", firebase: { sign_in_provider: "anonymous" } });
    const updateSpy = vi.spyOn(fake.db, "update").mockImplementationOnce(() => {
      throw Object.assign(new Error("duplicate key"), { code: "23505" });
    });
    try {
      await exchangeAs({
        uid: "anon-race",
        email: "race@example.com",
        email_verified: true,
        firebase: { sign_in_provider: "google.com" },
      });
    } finally {
      updateSpy.mockRestore();
    }
    expect(fake.rowsOf(fake.usersTable)[0].email).toBe("anon-race@firebase-uid.invalid");
  });

  it("a refresh token can be rotated only once", async () => {
    const a = await exchangeAs({ uid: "anon-rot", firebase: { sign_in_provider: "anonymous" } });
    await refreshPayload(a.refreshToken);
    const replay = await authTokenRoutes.request("/refresh", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: a.refreshToken }),
    });
    expect(replay.status).toBe(401);
  });
});
