import { dailyPosition, GENERATOR_VERSION } from "@web-games/chess-core";
import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import { signAccessToken } from "../../lib/jwt";
import { createChessRoutes } from "./routes";
import { harness } from "./test-helpers";

const token = (uid: string, provider = "google.com") =>
  signAccessToken({ sub: uid, uid, email: null, emailVerified: false, provider, admin: false });

function build() {
  const h = harness();
  const app = new Hono();
  app.route(
    "/games/chess",
    createChessRoutes({ service: h.service, removeIdentity: async () => undefined }),
  );
  const call = async (
    uid: string | null,
    method: string,
    path: string,
    body?: unknown,
    authorization?: string,
  ) => {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (authorization) headers.Authorization = authorization;
    else if (uid) headers.Authorization = `Bearer ${await token(uid)}`;
    const res = await app.request(`/games/chess${path}`, {
      method,
      headers,
      body: body === undefined || method === "GET" ? undefined : JSON.stringify(body),
    });
    return { status: res.status, json: (await res.json()) as Record<string, any> };
  };
  // The harness clock is 2026-12-11 12:00 UTC.
  const date = "2026-12-11";
  const target = dailyPosition(date).fen.split(" ")[0] as string;
  const payload = (over: Record<string, unknown> = {}) => ({
    date,
    placement: target,
    durationMs: 14_000,
    generatorVersion: GENERATOR_VERSION,
    ...over,
  });
  return { h, call, date, target, payload };
}

describe("POST /training/daily", () => {
  it("needs an API JWT", async () => {
    const { call, payload } = build();
    const none = await call(null, "POST", "/training/daily", payload());
    expect(none.status).toBe(401);
    expect(none.json.error.code).toBe("chess_authentication_required");
    const bad = await call(null, "POST", "/training/daily", payload(), "Bearer nope");
    expect(bad.status).toBe(401);
  });

  it("scores on the server and answers 201 with the result", async () => {
    const { call, payload, target } = build();
    const res = await call("ana", "POST", "/training/daily", payload({ accuracy: 12 }));
    expect(res.status).toBe(201);
    expect(res.json.result).toMatchObject({
      date: "2026-12-11",
      accuracy: 100,
      durationMs: 14_000,
      rank: 1,
    });
    const blank = await call(
      "ben",
      "POST",
      "/training/daily",
      payload({ placement: "8/8/8/8/8/8/8/8" }),
    );
    expect(blank.json.result).toMatchObject({ accuracy: 0, rank: 2 });
    expect(target).not.toContain(" ");
  });

  it("answers 409 already_submitted with the stored result on a repeat", async () => {
    const { call, payload } = build();
    const first = await call("cy", "POST", "/training/daily", payload({ durationMs: 9_000 }));
    const again = await call("cy", "POST", "/training/daily", payload({ durationMs: 1_500 }));
    expect(again.status).toBe(409);
    expect(again.json.error.code).toBe("already_submitted");
    expect(again.json.result).toEqual(first.json.result);
  });

  it("rejects a wrong generator version, bad dates, bad placements and bad bodies", async () => {
    const { call, payload } = build();
    const version = await call(
      "di",
      "POST",
      "/training/daily",
      payload({ generatorVersion: GENERATOR_VERSION + 1 }),
    );
    expect(version.status).toBe(409);
    expect(version.json.error.code).toBe("generator_mismatch");
    for (const over of [
      { date: "2026-12-09" },
      { date: "2026-12-13" },
      { date: "2026-02-30" },
      { date: "20261211" },
      { date: 20261211 },
      { placement: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1" },
      { placement: "xx" },
      { placement: 7 },
      { durationMs: "fast" },
      { durationMs: -5 },
      { generatorVersion: "1" },
    ]) {
      const res = await call("di", "POST", "/training/daily", payload(over));
      expect(res.status, JSON.stringify(over)).toBe(400);
      expect(res.json.error.code).toBe("chess_invalid_request");
    }
    expect((await call("di", "POST", "/training/daily", [])).status).toBe(400);
  });

  it("clamps the duration", async () => {
    const { call, payload } = build();
    const quick = await call("ed", "POST", "/training/daily", payload({ durationMs: 3 }));
    const slow = await call("fi", "POST", "/training/daily", payload({ durationMs: 10 ** 9 }));
    expect(quick.json.result.durationMs).toBe(1_000);
    expect(slow.json.result.durationMs).toBe(1_800_000);
  });
});

describe("GET /training/daily/:date/leaderboard", () => {
  it("is public, ordered, carries usernames and no uids", async () => {
    const { call, payload, date } = build();
    await call("gus", "PUT", "/profile", { nickname: "Gus_Gambit" });
    await call("gus", "POST", "/training/daily", payload({ durationMs: 30_000 }));
    await call("hal", "PUT", "/profile", { nickname: "Hal_Rook" });
    await call("hal", "POST", "/training/daily", payload({ durationMs: 12_000 }));
    const res = await call(null, "GET", `/training/daily/${date}/leaderboard`);
    expect(res.status).toBe(200);
    expect(res.json).toMatchObject({ date, generatorVersion: GENERATOR_VERSION, you: null });
    expect(res.json.entries).toEqual([
      { rank: 1, nickname: "Hal_Rook", accuracy: 100, durationMs: 12_000, you: false },
      { rank: 2, nickname: "Gus_Gambit", accuracy: 100, durationMs: 30_000, you: false },
    ]);
    expect(JSON.stringify(res.json)).not.toMatch(/gus|hal"/);
  });

  it("adds the caller's own rank and result, honours limit, and refreshes bad tokens", async () => {
    const { call, payload, date } = build();
    for (const [uid, ms] of [
      ["u1", 10_000],
      ["u2", 11_000],
      ["u3", 12_000],
    ] as const) {
      await call(uid, "POST", "/training/daily", payload({ durationMs: ms }));
    }
    const mine = await call("u3", "GET", `/training/daily/${date}/leaderboard?limit=2`);
    expect(mine.status).toBe(200);
    expect(mine.json.entries).toHaveLength(2);
    expect(mine.json.you).toMatchObject({ rank: 3, durationMs: 12_000, accuracy: 100 });
    const stranger = await call("zed", "GET", `/training/daily/${date}/leaderboard`);
    expect(stranger.json.you).toBeNull();
    const bad = await call(
      null,
      "GET",
      `/training/daily/${date}/leaderboard`,
      undefined,
      "Bearer x",
    );
    expect(bad.status).toBe(401);
  });

  it("validates the date and the limit", async () => {
    const { call } = build();
    for (const path of [
      "/training/daily/2026-13-01/leaderboard",
      "/training/daily/yesterday/leaderboard",
      "/training/daily/2026-12-11/leaderboard?limit=0",
      "/training/daily/2026-12-11/leaderboard?limit=101",
      "/training/daily/2026-12-11/leaderboard?limit=abc",
    ]) {
      const res = await call(null, "GET", path);
      expect(res.status, path).toBe(400);
    }
    const empty = await call(null, "GET", "/training/daily/2026-12-11/leaderboard");
    expect(empty.json.entries).toEqual([]);
  });

  it("drops a deleted account from the board", async () => {
    const { call, payload, date } = build();
    await call("jo", "POST", "/training/daily", payload());
    expect((await call("jo", "DELETE", "/account")).status).toBe(200);
    const res = await call(null, "GET", `/training/daily/${date}/leaderboard`);
    expect(res.json.entries).toEqual([]);
  });
});
