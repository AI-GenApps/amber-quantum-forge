import "./env";
import { describe, expect, it } from "vitest";
import { DrizzleArcadeStore } from "../drizzle-store";
import { createArcadeRoutes } from "../routes";
import { describeStoreContract } from "./store-contract";

/**
 * The real Drizzle store against an isolated PostgreSQL with the migrations applied. Skipped unless
 * ARCADE_TEST_DATABASE_URL is set (a throwaway local database, never a shared or remote one).
 */
const url = process.env.ARCADE_TEST_DATABASE_URL;
if (url) process.env.DATABASE_URL = url;

describeStoreContract("PostgreSQL", () => new DrizzleArcadeStore(), { skip: !url });

describe.skipIf(!url)("arcade routes on PostgreSQL", () => {
  it("round-trips a save and a daily result through the HTTP routes", async () => {
    const [{ Hono }, { signAccessToken }, { fakeCore, playGame }] = await Promise.all([
      import("hono"),
      import("../../../lib/jwt"),
      import("./fake-core"),
    ]);
    const { createArcadeRegistry } = await import("../registry");
    const app = new Hono();
    app.route(
      "/a",
      createArcadeRoutes({
        store: new DrizzleArcadeStore(),
        registry: createArcadeRegistry([
          { gameId: "fake-game", core: fakeCore, dailyRequiresFinish: true },
        ]),
        now: () => new Date(Date.UTC(2026, 11, 13, 12)),
        removeIdentity: async () => undefined,
      }),
    );
    const uid = `pg-${Math.random().toString(36).slice(2, 10)}`;
    const token = await signAccessToken({
      sub: uid,
      uid,
      email: null,
      emailVerified: false,
      provider: "anonymous",
      admin: false,
    });
    const call = async (method: string, path: string, body?: unknown) => {
      const res = await app.request(`/a/fake-game${path}`, {
        method,
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      return { status: res.status, json: (await res.json()) as any };
    };
    const saved = await call("PUT", "/save", {
      baseRevision: 0,
      version: 2,
      payload: { version: 2, coins: 3 },
    });
    expect(saved.json.save.revision).toBe(1);
    expect(
      (
        await call("PUT", "/save", {
          baseRevision: 0,
          version: 2,
          payload: { version: 2, coins: 4 },
        })
      ).status,
    ).toBe(409);
    const game = playGame(fakeCore.dailySeed("2026-12-13"));
    const daily = await call("POST", "/daily", {
      date: "2026-12-13",
      moves: fakeCore.encodeMoves(game.moves),
    });
    expect(daily.json).toMatchObject({ accepted: true, score: game.score, rank: 1 });
    expect((await call("GET", "/daily/leaderboard")).json.me.score).toBe(game.score);
    expect((await call("DELETE", "/account")).json).toEqual({ deleted: true });
    expect((await call("GET", "/save")).json.save).toBeNull();
    expect((await call("GET", "/daily/leaderboard")).json.me).toBeNull();
  });
});
