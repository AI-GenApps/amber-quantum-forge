import { MAX_DISPLAY_NAME_LENGTH, MAX_SAVE_PAYLOAD_BYTES } from "@web-games/arcade-contract";
import { describe, expect, it } from "vitest";
import { FAKE_GAME_ID } from "./fake-core";
import { harness, tokenFor } from "./harness";

const G = `/${FAKE_GAME_ID}`;

describe("authentication", () => {
  it("rejects every route without a valid API token", async () => {
    const { call, app } = harness();
    const requests: [string, string, unknown?][] = [
      ["GET", `${G}/profile`],
      ["PUT", `${G}/profile`, { displayName: "A" }],
      ["GET", `${G}/save`],
      ["PUT", `${G}/save`, { baseRevision: 0, version: 2, payload: { version: 2, coins: 1 } }],
      ["POST", `${G}/daily`, { date: "2026-12-13", moves: "A" }],
      ["GET", `${G}/daily/leaderboard`],
      ["DELETE", `${G}/account`],
      ["DELETE", "/account"],
    ];
    for (const [method, path, body] of requests) {
      const res = await call(null, method, path, body);
      expect([method, path, res.status]).toEqual([method, path, 401]);
      expect(res.json.error.code).toBe("unauthorized");
    }
    for (const authorization of [
      "Bearer nonsense",
      "Basic abc",
      "",
      `Bearer ${await tokenFor("u")}x`,
    ]) {
      const res = await app.request(`/games/arcade${G}/profile`, {
        headers: { Authorization: authorization },
      });
      expect(res.status).toBe(401);
    }
  });

  it("answers 401 before it reveals whether a game exists", async () => {
    const { call } = harness();
    expect((await call(null, "GET", "/no-such-game/profile")).status).toBe(401);
  });
});

describe("unknown games", () => {
  it("404 on every game route", async () => {
    const { call } = harness();
    const requests: [string, string, unknown?][] = [
      ["GET", "/nope/profile"],
      ["PUT", "/nope/profile", { displayName: "A" }],
      ["GET", "/nope/save"],
      ["PUT", "/nope/save", { baseRevision: 0, version: 1, payload: {} }],
      ["POST", "/nope/daily", { date: "2026-12-13", moves: "A" }],
      ["GET", "/nope/daily/leaderboard"],
      ["DELETE", "/nope/account"],
      ["GET", "/chess/profile"],
      ["GET", "/__proto__/profile"],
      ["GET", "/account/profile"],
    ];
    for (const [method, path, body] of requests) {
      const res = await call("u1", method, path, body);
      expect([method, path, res.status]).toEqual([method, path, 404]);
      expect(res.json.error.code).toBe("unknown_game");
    }
  });
});

describe("profile", () => {
  it("is created on first read and reports the sign-in provider", async () => {
    const { call } = harness();
    const guest = await call("u1", "GET", `${G}/profile`);
    expect(guest.status).toBe(200);
    expect(guest.json.profile).toMatchObject({
      gameId: FAKE_GAME_ID,
      uid: "u1",
      displayName: null,
      linkedProviders: [],
    });
    const apple = await call("u1", "GET", `${G}/profile`, undefined, { provider: "apple.com" });
    expect(apple.json.profile.linkedProviders).toEqual(["apple"]);
    expect(apple.json.profile.createdAt).toBe(guest.json.profile.createdAt);
    const google = await call("u2", "GET", `${G}/profile`, undefined, { provider: "google.com" });
    expect(google.json.profile.linkedProviders).toEqual(["google"]);
  });

  it("keeps a trimmed display name per game and clears it with null or an empty string", async () => {
    const { call } = harness();
    const set = await call("u1", "PUT", `${G}/profile`, { displayName: "  Ada   Lovelace " });
    expect(set.status).toBe(200);
    expect(set.json.profile.displayName).toBe("Ada Lovelace");
    expect((await call("u1", "GET", `${G}/profile`)).json.profile.displayName).toBe("Ada Lovelace");
    expect((await call("u1", "GET", "/fake-open/profile")).json.profile.displayName).toBeNull();
    expect(
      (await call("u1", "PUT", `${G}/profile`, { displayName: null })).json.profile.displayName,
    ).toBeNull();
    await call("u1", "PUT", `${G}/profile`, { displayName: "Bob" });
    expect(
      (await call("u1", "PUT", `${G}/profile`, { displayName: "  " })).json.profile.displayName,
    ).toBeNull();
  });

  it("accepts names in other scripts, including combining marks", async () => {
    const { call } = harness();
    for (const displayName of [
      "\u0906\u0936\u0941\u0924\u094b\u0937",
      "Zo\u00eb O'Neil-Smith",
      "\u5c71\u7530 \u592a\u90ce",
    ]) {
      const res = await call("u1", "PUT", `${G}/profile`, { displayName });
      expect([displayName, res.status]).toEqual([displayName, 200]);
      expect(res.json.profile.displayName).toBe(displayName);
    }
  });

  it("rejects bad display names", async () => {
    const { call } = harness();
    const bad = [
      "x".repeat(MAX_DISPLAY_NAME_LENGTH + 1),
      "<script>",
      "-leading",
      "emoji \u{1F600}",
      42,
      {},
      undefined,
    ];
    for (const displayName of bad) {
      const res = await call("u1", "PUT", `${G}/profile`, { displayName });
      expect([displayName, res.status]).toEqual([displayName, 400]);
      expect(res.json.error.code).toBe("bad_request");
    }
    expect((await call("u1", "PUT", `${G}/profile`, undefined, { raw: "not json" })).status).toBe(
      400,
    );
  });
});

describe("cloud save", () => {
  const put = (
    call: ReturnType<typeof harness>["call"],
    uid: string,
    baseRevision: number,
    coins: number,
  ) => call(uid, "PUT", `${G}/save`, { baseRevision, version: 2, payload: { version: 2, coins } });

  it("is empty at first, then versioned by revision", async () => {
    const { call } = harness();
    expect((await call("u1", "GET", `${G}/save`)).json).toEqual({ save: null });
    const first = await put(call, "u1", 0, 5);
    expect(first.status).toBe(200);
    expect(first.json).toMatchObject({
      status: "ok",
      save: { revision: 1, version: 2, payload: { version: 2, coins: 5 } },
    });
    const second = await put(call, "u1", 1, 9);
    expect(second.json.save.revision).toBe(2);
    expect((await call("u1", "GET", `${G}/save`)).json.save).toMatchObject({
      revision: 2,
      payload: { coins: 9 },
    });
  });

  it("answers 409 with the server copy when the base revision is stale", async () => {
    const { call } = harness();
    await put(call, "u1", 0, 5);
    await put(call, "u1", 1, 7);
    for (const base of [0, 1, 3]) {
      const res = await put(call, "u1", base, 100);
      expect(res.status).toBe(409);
      expect(res.json).toMatchObject({
        status: "conflict",
        save: { revision: 2, payload: { version: 2, coins: 7 } },
      });
    }
    expect((await call("u1", "GET", `${G}/save`)).json.save.payload.coins).toBe(7);
  });

  it("conflicts when a revision is claimed for a save that does not exist", async () => {
    const { call } = harness();
    const res = await put(call, "u1", 4, 1);
    expect(res.status).toBe(409);
    expect(res.json.save).toMatchObject({ revision: 0, payload: { version: 2, coins: 0 } });
    expect((await call("u1", "GET", `${G}/save`)).json).toEqual({ save: null });
  });

  it("keeps saves apart per player and per game", async () => {
    const { call } = harness();
    await put(call, "u1", 0, 1);
    expect((await call("u2", "GET", `${G}/save`)).json.save).toBeNull();
    expect((await call("u1", "GET", "/fake-open/save")).json.save).toBeNull();
    expect((await put(call, "u2", 0, 2)).status).toBe(200);
  });

  it("validates the payload with the core", async () => {
    const { call } = harness();
    const bad = [
      { version: 2, coins: -1 },
      { version: 1, coins: 1 },
      { version: 2 },
      [],
      "text",
      null,
    ];
    for (const payload of bad) {
      const res = await call("u1", "PUT", `${G}/save`, { baseRevision: 0, version: 2, payload });
      expect([JSON.stringify(payload), res.status]).toEqual([JSON.stringify(payload), 400]);
    }
    for (const body of [
      { baseRevision: -1, version: 2, payload: { version: 2, coins: 1 } },
      { baseRevision: 0.5, version: 2, payload: { version: 2, coins: 1 } },
      { baseRevision: 0, version: 0, payload: { version: 2, coins: 1 } },
      { baseRevision: 0, version: 2 },
      "nope",
    ]) {
      expect((await call("u1", "PUT", `${G}/save`, body)).status).toBe(400);
    }
    expect((await call("u1", "GET", `${G}/save`)).json.save).toBeNull();
  });

  it("strips fields the core does not know (the stored copy is the validated one)", async () => {
    const { call } = harness();
    const res = await call("u1", "PUT", `${G}/save`, {
      baseRevision: 0,
      version: 2,
      payload: { version: 2, coins: 3, injected: "x".repeat(50) },
    });
    expect(res.json.save.payload).toEqual({ version: 2, coins: 3 });
  });

  it("enforces the payload size limit", async () => {
    const { call } = harness();
    const padded = { version: 2, coins: 1, pad: "x".repeat(MAX_SAVE_PAYLOAD_BYTES) };
    const res = await call("u1", "PUT", `${G}/save`, {
      baseRevision: 0,
      version: 2,
      payload: padded,
    });
    expect(res.status).toBe(413);
    expect(res.json.error.code).toBe("payload_too_large");
    const huge = await call("u1", "PUT", `${G}/save`, undefined, {
      raw: JSON.stringify({
        baseRevision: 0,
        version: 2,
        payload: { pad: "y".repeat(MAX_SAVE_PAYLOAD_BYTES * 2) },
      }),
    });
    expect(huge.status).toBe(413);
    const multibyte = await call("u1", "PUT", `${G}/save`, {
      baseRevision: 0,
      version: 2,
      payload: { version: 2, coins: 1, pad: "é".repeat(MAX_SAVE_PAYLOAD_BYTES / 2 + 10) },
    });
    expect(multibyte.status).toBe(413);
    expect((await call("u1", "GET", `${G}/save`)).json.save).toBeNull();
  });
});
