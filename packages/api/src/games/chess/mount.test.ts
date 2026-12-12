import { describe, expect, it } from "vitest";
import { app } from "../../index";
import { InMemoryChessStore } from "./memory-store";

describe("chess is mounted under /games/chess in the API app", () => {
  it("serves the game routes (401 without a token) ahead of the generic game routes", async () => {
    const res = await app.request("/games/chess/profile");
    expect(res.status).toBe(401);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe(
      "chess_authentication_required",
    );
  });

  it("serves the admin test-player route, closed to callers without a token", async () => {
    const res = await app.request("/games/chess/admin/players", { method: "POST" });
    expect(res.status).toBe(401);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe(
      "chess_authentication_required",
    );
  });

  it("serves the cron sweep with CRON_SECRET and fails closed without it", async () => {
    const res = await app.request("/games/chess/cron/sweep-timeouts");
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "unauthorized" });
  });
});

describe("InMemoryChessStore", () => {
  it("rolls every write back when the transaction throws", async () => {
    const store = new InMemoryChessStore();
    const now = new Date();
    await expect(
      store.transact(async (tx) => {
        await tx.insertPlayerIfMissing({
          uid: "u",
          nickname: "U",
          rating: 1200,
          games: 0,
          createdAt: now,
          updatedAt: now,
        });
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");
    expect(await store.transact((tx) => tx.getPlayer("u"))).toBeNull();
  });
});
