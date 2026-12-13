import { SAVE_VERSION } from "@web-games/solitaire-core";
import { describe, expect, it } from "vitest";
import { accountKindFor } from "./account";
import { MAX_SAVE_BODY_BYTES } from "./contracts";
import { build, sampleSave } from "./test-helpers";

describe("authentication", () => {
  const routes: [string, string, unknown?][] = [
    ["GET", "/profile"],
    ["PUT", "/profile", { displayName: "Ada" }],
    ["GET", "/save"],
    ["PUT", "/save", { baseRevision: 0, schemaVersion: SAVE_VERSION, payload: {} }],
    [
      "POST",
      "/daily/result",
      { date: "2026-12-13", variant: "klondike", moves: "AAA", timeMs: 5000 },
    ],
    ["GET", "/daily/leaderboard?variant=klondike"],
    ["DELETE", "/account"],
  ];

  it.each(routes)("%s %s requires a valid API token", async (method, path, body) => {
    const { call, memory } = build();
    const anonymous = await call(null, method, path, body);
    expect(anonymous.status).toBe(401);
    expect(anonymous.json.error.code).toBe("solitaire_authentication_required");
    const forged = await call(null, method, path, body, {
      headers: { Authorization: "Bearer not-a-jwt" },
    });
    expect(forged.status).toBe(401);
    expect(memory?.players.size).toBe(0);
    expect(memory?.saves.size).toBe(0);
  });
});

describe("account kind", () => {
  it("maps the provider claim like chess", () => {
    expect(accountKindFor("u", "anonymous")).toBe("guest");
    expect(accountKindFor("u", "apple.com")).toBe("apple");
    expect(accountKindFor("u", "google.com")).toBe("google");
    expect(accountKindFor("u", "password")).toBe("other");
    expect(accountKindFor("chess-test:bot", "anonymous")).toBe("other");
  });
});

describe("profile", () => {
  it("creates a default profile on first read and returns the account kind", async () => {
    const { call } = build();
    const first = await call("u1", "GET", "/profile", undefined, { provider: "google.com" });
    expect(first.status).toBe(200);
    expect(first.json.profile.displayName).toMatch(/^Player\d{4}$/);
    expect(first.json.account).toEqual({ kind: "google" });
    expect(Object.keys(first.json.profile).sort()).toEqual(["createdAt", "displayName"]);
    const again = await call("u1", "GET", "/profile");
    expect(again.json.profile).toEqual(first.json.profile);
    expect(again.json.account).toEqual({ kind: "guest" });
  });

  it("renames the player and trims the name", async () => {
    const { call } = build();
    const put = await call("u1", "PUT", "/profile", { displayName: "  Ada Lovelace  " });
    expect(put.status).toBe(200);
    expect(put.json.profile.displayName).toBe("Ada Lovelace");
    const got = await call("u1", "GET", "/profile");
    expect(got.json.profile.displayName).toBe("Ada Lovelace");
  });

  it.each([
    ["too short", "a"],
    ["too long", "x".repeat(21)],
    ["symbols", "bad<name>"],
    ["double space", "two  spaces"],
    ["emoji", "party🎉"],
    ["blank", "   "],
    ["not a string", 42],
  ])("rejects a %s display name", async (_label, displayName) => {
    const { call, memory } = build();
    const res = await call("u1", "PUT", "/profile", { displayName });
    expect(res.status).toBe(400);
    expect(res.json.error.code).toBe("solitaire_invalid_display_name");
    expect(memory?.players.size).toBe(0);
  });

  it("rejects a body that is not a JSON object", async () => {
    const { call } = build();
    expect((await call("u1", "PUT", "/profile", undefined, { raw: "not json" })).status).toBe(400);
    expect((await call("u1", "PUT", "/profile", undefined, { raw: "[1]" })).status).toBe(400);
  });
});

describe("save", () => {
  const put = (
    baseRevision: number,
    payload: unknown = sampleSave(),
    schemaVersion = SAVE_VERSION,
  ) => ({
    baseRevision,
    schemaVersion,
    payload,
  });

  it("is empty until the first write, then versions every accepted write", async () => {
    const { call } = build();
    expect((await call("u1", "GET", "/save")).json).toEqual({ save: null });
    const first = await call("u1", "PUT", "/save", put(0));
    expect(first.status).toBe(200);
    expect(first.json.save.revision).toBe(1);
    expect(first.json.save.schemaVersion).toBe(SAVE_VERSION);
    expect(first.json.save.payload.onboardingDone).toBe(true);
    const second = await call("u1", "PUT", "/save", put(1, sampleSave({ sound: false })));
    expect(second.json.save.revision).toBe(2);
    const got = await call("u1", "GET", "/save");
    expect(got.json.save.revision).toBe(2);
    expect(got.json.save.payload.settings.sound).toBe(false);
  });

  it("answers a stale base revision with 409 and the server copy", async () => {
    const { call } = build();
    await call("u1", "PUT", "/save", put(0));
    await call("u1", "PUT", "/save", put(1, sampleSave({ sound: false })));
    const stale = await call("u1", "PUT", "/save", put(1, sampleSave({ music: false })));
    expect(stale.status).toBe(409);
    expect(stale.json.error.code).toBe("solitaire_save_conflict");
    expect(stale.json.server.revision).toBe(2);
    expect(stale.json.server.payload.settings.sound).toBe(false);
    expect(stale.json.server.payload.settings.music).toBe(true);
    const unchanged = await call("u1", "GET", "/save");
    expect(unchanged.json.save.revision).toBe(2);
  });

  it("refuses a first write that claims an existing revision and a blind overwrite", async () => {
    const { call } = build();
    const ahead = await call("u1", "PUT", "/save", put(5));
    expect(ahead.status).toBe(409);
    expect(ahead.json.server).toBeNull();
    await call("u1", "PUT", "/save", put(0));
    const blind = await call("u1", "PUT", "/save", put(0, sampleSave({ sound: false })));
    expect(blind.status).toBe(409);
    expect(blind.json.server.revision).toBe(1);
  });

  it("accepts exactly one of two concurrent writes from the same revision", async () => {
    const { call } = build();
    await call("u1", "PUT", "/save", put(0));
    const [a, b] = await Promise.all([
      call("u1", "PUT", "/save", put(1, sampleSave({ sound: false }))),
      call("u1", "PUT", "/save", put(1, sampleSave({ music: false }))),
    ]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
  });

  it("keeps every account's save separate", async () => {
    const { call } = build();
    await call("u1", "PUT", "/save", put(0, sampleSave({ sound: false })));
    expect((await call("u2", "GET", "/save")).json).toEqual({ save: null });
    const other = await call("u2", "PUT", "/save", put(0));
    expect(other.status).toBe(200);
    expect((await call("u1", "GET", "/save")).json.save.payload.settings.sound).toBe(false);
  });

  it("stores the validated save, not the raw payload", async () => {
    const { call } = build();
    const payload = {
      ...sampleSave(),
      settings: { ...sampleSave().settings, cardBack: "locked-or-unknown", sound: "yes" },
      injected: { huge: "x".repeat(1000) },
    };
    const res = await call("u1", "PUT", "/save", put(0, payload));
    expect(res.status).toBe(200);
    expect(res.json.save.payload.injected).toBeUndefined();
    expect(res.json.save.payload.settings.cardBack).not.toBe("locked-or-unknown");
    expect(typeof res.json.save.payload.settings.sound).toBe("boolean");
  });

  it("drops an in-progress game whose move log does not replay", async () => {
    const { call } = build();
    const base = sampleSave();
    const forged = {
      ...base,
      games: {
        ...base.games,
        klondike: {
          key: "klondike-d1",
          seed: 7,
          moves: "ZZZZZZ",
          seconds: 3,
          hints: 0,
          undos: 0,
          dailyDate: null,
        },
      },
    };
    const res = await call("u1", "PUT", "/save", put(0, forged));
    expect(res.status).toBe(200);
    expect(res.json.save.payload.games.klondike).toBeNull();
  });

  it("migrates an older schema version before storing it", async () => {
    const { call } = build();
    const v1 = {
      settings: {},
      stats: { klondike: { played: 3, won: 2, streak: 1, bestStreak: 2 } },
      daily: { streak: { current: 2, longest: 3, lastDay: null } },
    };
    const res = await call("u1", "PUT", "/save", put(0, v1, 1));
    expect(res.status).toBe(200);
    expect(res.json.save.schemaVersion).toBe(SAVE_VERSION);
    expect(res.json.save.payload.stats["klondike-d1"].played).toBe(3);
    expect(res.json.save.payload.daily.streak.longest).toBe(3);
  });

  it.each([
    ["a string payload", { baseRevision: 0, schemaVersion: SAVE_VERSION, payload: "nope" }, 422],
    ["an array payload", { baseRevision: 0, schemaVersion: SAVE_VERSION, payload: [] }, 422],
    ["a missing payload", { baseRevision: 0, schemaVersion: SAVE_VERSION }, 422],
    [
      "a newer schema version",
      { baseRevision: 0, schemaVersion: SAVE_VERSION + 1, payload: {} },
      400,
    ],
    ["schema version zero", { baseRevision: 0, schemaVersion: 0, payload: {} }, 400],
    ["a missing base revision", { schemaVersion: SAVE_VERSION, payload: {} }, 400],
    [
      "a negative base revision",
      { baseRevision: -1, schemaVersion: SAVE_VERSION, payload: {} },
      400,
    ],
    [
      "a fractional base revision",
      { baseRevision: 0.5, schemaVersion: SAVE_VERSION, payload: {} },
      400,
    ],
  ])("rejects %s without storing anything", async (_label, body, status) => {
    const { call, memory } = build();
    const res = await call("u1", "PUT", "/save", body);
    expect(res.status).toBe(status);
    expect(memory?.saves.size).toBe(0);
  });

  it("enforces the payload size limit by declared length and by actual size", async () => {
    const { call, memory } = build();
    const big = JSON.stringify({
      baseRevision: 0,
      schemaVersion: SAVE_VERSION,
      payload: { filler: "x".repeat(MAX_SAVE_BODY_BYTES) },
    });
    const actual = await call("u1", "PUT", "/save", undefined, { raw: big });
    expect(actual.status).toBe(413);
    expect(actual.json.error.code).toBe("solitaire_payload_too_large");
    const declared = await call("u1", "PUT", "/save", undefined, {
      raw: "{}",
      headers: { "Content-Length": String(MAX_SAVE_BODY_BYTES + 1) },
    });
    expect(declared.status).toBe(413);
    expect(memory?.saves.size).toBe(0);
    const multibyte = JSON.stringify({ payload: "é".repeat(MAX_SAVE_BODY_BYTES / 2 + 1) });
    expect((await call("u1", "PUT", "/save", undefined, { raw: multibyte })).status).toBe(413);
  });
});
