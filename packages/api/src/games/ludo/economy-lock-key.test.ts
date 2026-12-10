import { describe, expect, it } from "vitest";
import { lockSubjectWallet } from "./economy-drizzle-store-purchase";
import { PG_LOCK_KEY_SEPARATOR, pgLockKey } from "./economy-store-keys";

// Regression: the wallet advisory-lock key used to be joined with NUL
// (`\u0000`), which PostgreSQL rejects in a text parameter ("invalid byte
// sequence for encoding UTF8: 0x00"). Every wallet-locked Drizzle economy write
// (including the free-play win reward granted when an online match finished)
// threw, and the match command/read surfaced it as a 503 `ludo_unavailable`.
// These run without a database; `economy-drizzle-capped-postgres.test.ts`
// exercises the same path against a real PostgreSQL when one is configured.

type LockTransaction = Parameters<typeof lockSubjectWallet>[0];

function stringParams(query: unknown): string[] {
  const chunks = (query as { queryChunks?: unknown[] }).queryChunks ?? [];
  return chunks.flatMap((chunk) => (typeof chunk === "string" ? [chunk] : []));
}

describe("PostgreSQL advisory lock keys", () => {
  it("never contain a NUL byte and keep their parts distinguishable", () => {
    const key = pgLockKey("ludo", "debug", "subject-1", "wallet");
    expect(key).not.toContain("\u0000");
    expect(key.split(PG_LOCK_KEY_SEPARATOR)).toEqual(["ludo", "debug", "subject-1", "wallet"]);
  });

  it("sends a NUL-free wallet lock key to the database", async () => {
    const captured: unknown[] = [];
    const transaction = {
      execute: async (query: unknown) => {
        captured.push(query);
        return [];
      },
    } as unknown as LockTransaction;

    await lockSubjectWallet(transaction, "debug", "subject-1");

    expect(captured).toHaveLength(1);
    const params = stringParams(captured[0]).filter((value) => value.includes("subject-1"));
    expect(params).toHaveLength(1);
    expect(params[0]).not.toContain("\u0000");
  });
});
