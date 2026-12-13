import { describe, expect, it, vi } from "vitest";
import { ApiError } from "../../src/online/net/http";
import { createTrainingApi, TrainingApiError } from "../../src/online/net/training-api";
import { BASE, createWorld } from "./world";

const BODY = {
  date: "2026-12-10",
  placement: "8/8/8/8/8/8/8/4K3",
  durationMs: 33_000,
  generatorVersion: 1,
};

const jsonReply = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

describe("training api", () => {
  it("starts the guest session on first use and submits with its token", async () => {
    const world = createWorld();
    expect(world.exchanges).toBe(0);
    const result = await world.api.submitDaily(BODY);
    expect(world.exchanges).toBe(1);
    expect(world.requests).toEqual([
      "POST /api/auth/exchange",
      "POST /api/games/chess/training/daily",
    ]);
    expect(result).toMatchObject({ date: "2026-12-10", rank: 1 });
    expect(world.posts[0]).toEqual(BODY);
    const headers = world.fetch.mock.calls[1]?.[1]?.headers as Record<string, string>;
    expect(headers.Authorization).toMatch(/^Bearer /);
  });

  it("raises already_submitted with the server's stored result", async () => {
    const world = createWorld();
    const first = await world.api.submitDaily(BODY);
    const error = await world.api.submitDaily(BODY).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TrainingApiError);
    expect(error).toMatchObject({ status: 409, code: "already_submitted", result: first });
  });

  it("reports an unreachable server as a network error", async () => {
    const world = createWorld();
    world.offline = true;
    const error = await world.api.submitDaily(BODY).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).isNetwork).toBe(true);
    const board = await world.api.leaderboard("2026-12-10").catch((e: unknown) => e);
    expect((board as ApiError).isNetwork).toBe(true);
  });

  it("renews the session once after a 401 and retries", async () => {
    const world = createWorld();
    world.script.set("POST daily", [{ status: 401, body: { error: { code: "expired" } } }]);
    const result = await world.api.submitDaily(BODY);
    expect(result.rank).toBe(1);
    expect(world.exchanges).toBe(2);
  });

  it("reads the board with the caller's own result", async () => {
    const world = createWorld();
    world.add("2026-12-10", [{ uid: "u-a", nickname: "Ada", accuracy: 100, durationMs: 20_000 }]);
    await world.api.submitDaily(BODY);
    const board = await world.api.leaderboard("2026-12-10", 50);
    expect(board.entries.map((entry) => [entry.rank, entry.nickname, entry.you])).toEqual([
      [1, "Ada", false],
      [2, "player1234", true],
    ]);
    expect(board.you?.rank).toBe(2);
    expect(world.requests.at(-1)).toBe(
      "GET /api/games/chess/training/daily/2026-12-10/leaderboard?limit=50",
    );
  });

  it("still reads the public board when the guest cannot sign in", async () => {
    const calls: Array<Record<string, string>> = [];
    const api = createTrainingApi({
      base: BASE,
      fetch: async (_url, init) => {
        calls.push(init?.headers as Record<string, string>);
        return jsonReply(200, { date: "2026-12-10", generatorVersion: 1, entries: [], you: null });
      },
      auth: {
        token: async () => {
          throw new ApiError(403, "guest_sign_in_failed", "no guest");
        },
        renew: async () => false,
      },
    });
    const board = await api.leaderboard("2026-12-10");
    expect(board.entries).toEqual([]);
    expect(calls[0]?.Authorization).toBeUndefined();
  });

  it("falls back to an anonymous read when the token stays refused", async () => {
    const seen: Array<string | undefined> = [];
    const api = createTrainingApi({
      base: BASE,
      fetch: async (_url, init) => {
        const header = ((init?.headers ?? {}) as { Authorization?: string }).Authorization;
        seen.push(header);
        return header
          ? jsonReply(401, { error: { code: "chess_authentication_required" } })
          : jsonReply(200, { date: "2026-12-10", generatorVersion: 1, entries: [], you: null });
      },
      auth: { token: async () => "stale", renew: vi.fn(async () => false) },
    });
    await expect(api.leaderboard("2026-12-10")).resolves.toMatchObject({ entries: [] });
    expect(seen).toEqual(["Bearer stale", undefined]);
  });

  it("rejects an unreadable answer", async () => {
    const api = createTrainingApi({
      base: BASE,
      fetch: async () => jsonReply(200, { nothing: true }),
      auth: { token: async () => "t", renew: async () => false },
    });
    await expect(api.submitDaily(BODY)).rejects.toMatchObject({ code: "bad_answer" });
    await expect(api.leaderboard("2026-12-10")).rejects.toMatchObject({ code: "bad_answer" });
  });
});
