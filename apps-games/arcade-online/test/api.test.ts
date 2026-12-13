import { describe, expect, it } from "vitest";
import { createArcadeApi } from "../src/api";
import { parseLeaderboard, parseProfile } from "../src/api-parse";
import { type ApiError, createHttp } from "../src/http";
import { BASE, GAME, json, paths } from "./helpers";

const apiWith = (answer: (method: string, path: string) => Response) =>
  createArcadeApi(
    createHttp({
      base: BASE,
      fetch: async (url, init) => answer(init?.method ?? "GET", url.replace(BASE, "")),
      token: async () => "t",
    }),
    GAME,
  );

const RECORD = {
  revision: 3,
  version: 1,
  payload: { games: 2 },
  updatedAt: "2026-12-13T00:00:00Z",
};

describe("arcade api", () => {
  it("talks to the contract's routes for its game id", async () => {
    const seen: string[] = [];
    const api = apiWith((method, path) => {
      seen.push(`${method} ${path}`);
      if (path === paths.save) return json(200, { save: null });
      if (path === paths.account) return json(200, { deleted: true });
      if (path === paths.profile) {
        return json(200, {
          gameId: GAME,
          uid: "u",
          displayName: null,
          linkedProviders: [],
          createdAt: "",
        });
      }
      return json(200, { gameId: GAME, date: "2026-12-13", entries: [], total: 0, me: null });
    });
    await api.profile();
    expect(await api.getSave()).toBeNull();
    await api.leaderboard("2026-12-13");
    await api.deleteAccount();
    expect(seen).toEqual([
      `GET /api/games/arcade/${GAME}/profile`,
      `GET /api/games/arcade/${GAME}/save`,
      `GET /api/games/arcade/${GAME}/daily/leaderboard?date=2026-12-13`,
      `DELETE /api/games/arcade/${GAME}/account`,
    ]);
  });

  it("sets the display name with PUT profile", async () => {
    let sent: unknown = null;
    const api = createArcadeApi(
      createHttp({
        base: BASE,
        fetch: async (_url, init) => {
          sent = JSON.parse(String(init?.body));
          return json(200, {
            profile: {
              gameId: GAME,
              uid: "u",
              displayName: "Ann",
              linkedProviders: [],
              createdAt: "",
            },
          });
        },
        token: async () => "t",
      }),
      GAME,
    );
    expect((await api.setDisplayName("Ann")).displayName).toBe("Ann");
    expect(sent).toEqual({ displayName: "Ann" });
  });

  it("returns ok and conflict answers of PUT save", async () => {
    const ok = apiWith(() => json(200, { status: "ok", save: RECORD }));
    expect(await ok.putSave({ baseRevision: 2, version: 1, payload: {} })).toEqual({
      status: "ok",
      save: RECORD,
    });
    const conflict = apiWith(() => json(409, { status: "conflict", save: RECORD }));
    expect(await conflict.putSave({ baseRevision: 0, version: 1, payload: {} })).toEqual({
      status: "conflict",
      save: RECORD,
    });
  });

  it("falls back to reading the save when a 409 attaches none, and rethrows when there is none", async () => {
    const reads = apiWith((method) =>
      method === "PUT"
        ? json(409, { error: { code: "revision_conflict", message: "stale" } })
        : json(200, { save: RECORD }),
    );
    expect((await reads.putSave({ baseRevision: 0, version: 1, payload: {} })).status).toBe(
      "conflict",
    );
    const none = apiWith((method) =>
      method === "PUT"
        ? json(409, { error: { code: "revision_conflict", message: "stale" } })
        : json(200, { save: null }),
    );
    await expect(none.putSave({ baseRevision: 0, version: 1, payload: {} })).rejects.toMatchObject({
      status: 409,
      code: "revision_conflict",
    });
  });

  it("passes other errors through with their contract code", async () => {
    const api = apiWith(() => json(413, { error: { code: "payload_too_large", message: "big" } }));
    const error = (await api
      .putSave({ baseRevision: 0, version: 1, payload: {} })
      .catch((e: unknown) => e)) as ApiError;
    expect(error).toMatchObject({ status: 413, code: "payload_too_large" });
  });

  it("calls an unexpected answer a bad_answer instead of passing it on", async () => {
    const api = apiWith(() => json(200, { nonsense: true }));
    await expect(api.profile()).rejects.toMatchObject({ code: "bad_answer" });
    await expect(api.getSave()).rejects.toMatchObject({ code: "bad_answer" });
    await expect(api.submitDaily({ date: "2026-12-13", moves: "A" })).rejects.toMatchObject({
      code: "bad_answer",
    });
    await expect(api.leaderboard()).rejects.toMatchObject({ code: "bad_answer" });
  });
});

describe("parsers", () => {
  it("reads the wrapped profile of the server and a bare one", () => {
    const bare = {
      gameId: GAME,
      uid: "u",
      displayName: null,
      linkedProviders: ["apple"],
      createdAt: "",
    };
    expect(parseProfile({ profile: bare })).toEqual(parseProfile(bare));
    expect(parseProfile({ profile: bare }).linkedProviders).toEqual(["apple"]);
  });

  it("keeps only known providers of a profile", () => {
    expect(
      parseProfile({
        gameId: GAME,
        uid: "u",
        displayName: "Ann",
        linkedProviders: ["google", "x", "apple"],
      }),
    ).toMatchObject({ displayName: "Ann", linkedProviders: ["apple", "google"] });
  });

  it("drops leaderboard rows that are not rows and keeps the player's own rank", () => {
    const board = parseLeaderboard({
      gameId: GAME,
      date: "2026-12-13",
      entries: [
        { rank: 1, displayName: "A", score: 10, best: 4, movesCount: 3, isMe: false },
        "x",
        { rank: "2" },
      ],
      total: 40,
      me: { rank: 17, displayName: "Me", score: 5, best: 2, movesCount: 1, isMe: true },
    });
    expect(board.entries).toHaveLength(1);
    expect(board.total).toBe(40);
    expect(board.me).toMatchObject({ rank: 17, isMe: true });
  });
});
