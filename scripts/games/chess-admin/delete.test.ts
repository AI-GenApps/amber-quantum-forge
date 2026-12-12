import { describe, expect, test } from "bun:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { UsageError } from "../ludo-admin/args";
import { run } from "./cli";
import type { Ctx } from "./context";
import { ChessApiError } from "./http";
import { PlayerStore } from "./store";

function setup(reply: () => { status?: number; json?: unknown }) {
  const calls: Array<{ method: string; url: string; authorization?: string }> = [];
  const lines: string[] = [];
  const store = new PlayerStore(join(mkdtempSync(join(tmpdir(), "chess-admin-")), "players.json"));
  store.savePlayer({
    handle: "bot",
    uid: "chess-test:bot",
    nickname: "Test bot",
    baseUrl: "https://backend.test",
    accessToken: { token: "player-jwt", expiresAt: 1_800_000_000_000 + 3_600_000 },
    refreshToken: "rt1.1.r",
    createdAt: "2026-12-12T00:00:00.000Z",
  });
  const ctx: Ctx = {
    fetch: async (input, init) => {
      calls.push({
        method: init?.method ?? "GET",
        url: String(input),
        authorization: (init?.headers as Record<string, string> | undefined)?.authorization,
      });
      const next = reply();
      return new Response(JSON.stringify(next.json ?? {}), { status: next.status ?? 200 });
    },
    now: () => 1_800_000_000_000,
    sleep: async () => undefined,
    rng: () => 0.5,
    out: (line) => lines.push(line),
    apiKey: () => "web-api-key",
    openSocket: () => {
      throw new Error("no sockets here");
    },
    store,
    baseUrl: "https://backend.test",
    env: {},
  };
  return { ctx, calls, lines, store };
}

describe("delete", () => {
  test("calls DELETE /account as the test player and forgets its cached tokens", async () => {
    const { ctx, calls, lines, store } = setup(() => ({ json: { deleted: true } }));
    await run(["delete", "--as", "bot"], ctx);
    expect(calls).toEqual([
      {
        method: "DELETE",
        url: "https://backend.test/api/games/chess/account",
        authorization: "Bearer player-jwt",
      },
    ]);
    expect(store.player("bot")).toBeUndefined();
    expect(lines.join("\n")).toContain("deleted the chess account of test player 'bot'");
  });

  test("keeps the cache when the server refuses and requires --as", async () => {
    const { ctx, store } = setup(() => ({
      status: 503,
      json: { error: { code: "chess_unavailable", message: "down" } },
    }));
    const error = await run(["delete", "--as", "bot"], ctx).catch((cause: unknown) => cause);
    expect(error).toBeInstanceOf(ChessApiError);
    expect(store.player("bot")).toBeDefined();
    const missing = await run(["delete"], ctx).catch((cause: unknown) => cause);
    expect(missing).toBeInstanceOf(UsageError);
  });
});
