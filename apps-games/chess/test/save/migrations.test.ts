import { BACKUP_SUFFIX, createMemoryAdapter } from "@web-games/kit";
import { describe, expect, it } from "vitest";
import {
  LEGACY_BACKUP_SUFFIX,
  migrateSaveData,
  migrateV0ToV1,
  migrateV1ToV2,
  migrateV2ToV3,
  type SaveV0,
} from "../../src/save/migrations";
import { defaultSave, validateSave } from "../../src/save/schema";
import { createChessStore } from "../../src/save/store";
import { SAVE_KEY } from "../../src/save/types";

const V0_FIXTURE: SaveV0 = {
  rating: 1234,
  gamesPlayed: 27,
  puzzleStars: { "c1-01": 3, "c1-02": 2, "c2-05": 1, "zz-00": 3 },
  streak: 8,
  lastDaily: "2026-11-30",
  boardTheme: "felt-parchment",
  soundOn: false,
  seenIntro: true,
};

const envelope = (v: number, data: unknown): string => JSON.stringify({ v, data });

describe("migrateV0ToV1", () => {
  it("maps the v0 shape onto v1 without losing data", () => {
    const save = validateSave(migrateV0ToV1(V0_FIXTURE));
    expect(save.rating).toEqual({ rating: 1234, ratedGames: 27, peak: 1234 });
    expect(save.puzzles["c1-01"]?.stars).toBe(3);
    expect(save.puzzles["c1-02"]?.stars).toBe(2);
    expect(save.puzzles["c2-05"]?.stars).toBe(1);
    expect(save.puzzles["zz-00"]).toBeUndefined();
    expect(save.daily.streak).toMatchObject({ current: 8, longest: 8, lastDay: "2026-11-30" });
    expect(save.daily.streak.medallions).toEqual([3, 7]);
    expect(save.settings.sound).toBe(false);
    expect(save.onboardingDone).toBe(true);
  });

  it("starts the new v1 fields from their defaults", () => {
    const save = validateSave(migrateV0ToV1(V0_FIXTURE));
    expect(save.history).toEqual([]);
    expect(save.game).toBeNull();
    expect(save.stats).toEqual(defaultSave().stats);
    expect(save.daily.results).toEqual({});
    expect(save.settings.boardTheme).toBe("shatranj");
  });

  it("migrates an empty v0 object to a valid save", () => {
    expect(validateSave(migrateV0ToV1({}))).toEqual(defaultSave());
  });

  it("throws on a non-object so the loop can reject it", () => {
    expect(() => migrateV0ToV1(null)).toThrow();
    expect(() => migrateV0ToV1("x")).toThrow();
  });
});

describe("migrateSaveData loop", () => {
  it("runs every step from the source version up to the current one", () => {
    expect(migrateSaveData(V0_FIXTURE, 0)).toEqual(
      migrateV2ToV3(migrateV1ToV2(migrateV0ToV1(V0_FIXTURE))),
    );
    expect(migrateSaveData(V0_FIXTURE, 0, 1)).toEqual(migrateV0ToV1(V0_FIXTURE));
    expect(migrateSaveData({ same: true }, 3)).toEqual({ same: true });
  });

  it("rejects a version it has no migration for", () => {
    expect(() => migrateSaveData({}, 5, 7)).toThrow(/no migration from v5/);
  });
});

describe("loading an old save", () => {
  it("upgrades an enveloped v0 save on load and keeps the original", async () => {
    const raw = envelope(0, V0_FIXTURE);
    const adapter = createMemoryAdapter({ [SAVE_KEY]: raw });
    const store = createChessStore(adapter);
    const result = await store.load();
    expect(result.status).toBe("loaded");
    expect(store.get().rating.rating).toBe(1234);
    expect(adapter.entries.get(`${SAVE_KEY}${LEGACY_BACKUP_SUFFIX}`)).toBe(raw);
    expect(JSON.parse(adapter.entries.get(SAVE_KEY) ?? "").v).toBe(3);
  });

  it("upgrades a bare preview object that has no envelope", async () => {
    const adapter = createMemoryAdapter({ [SAVE_KEY]: JSON.stringify(V0_FIXTURE) });
    const store = createChessStore(adapter);
    await store.load();
    expect(store.get().daily.streak.current).toBe(8);
    expect(store.get().puzzles["c1-02"]?.stars).toBe(2);
  });

  it("falls back to defaults for a v0 save that cannot migrate", async () => {
    const raw = envelope(0, "garbage");
    const adapter = createMemoryAdapter({ [SAVE_KEY]: raw });
    const store = createChessStore(adapter);
    const result = await store.load();
    expect(result.status).toBe("recovered");
    expect(store.get()).toEqual(defaultSave());
    expect(await store.readBackup()).toBe(raw);
  });

  it("does not touch a current save", async () => {
    const raw = envelope(3, defaultSave());
    const adapter = createMemoryAdapter({ [SAVE_KEY]: raw });
    const result = await createChessStore(adapter).load();
    expect(result.status).toBe("loaded");
    expect(adapter.entries.has(`${SAVE_KEY}${LEGACY_BACKUP_SUFFIX}`)).toBe(false);
  });
});

describe("unknown future versions", () => {
  it("falls back to defaults and keeps the future save as a backup", async () => {
    const raw = envelope(7, { rating: { rating: 2500 }, brandNewField: [1, 2, 3] });
    const adapter = createMemoryAdapter({ [SAVE_KEY]: raw });
    const store = createChessStore(adapter);
    const result = await store.load();
    expect(result.status).toBe("recovered");
    expect(result.reason).toBe("future-version");
    expect(result.fromVersion).toBe(7);
    expect(store.get()).toEqual(defaultSave());
    expect(adapter.entries.get(`${SAVE_KEY}${BACKUP_SUFFIX}`)).toBe(raw);
    expect(await store.readBackup()).toBe(raw);
    expect(adapter.entries.get(SAVE_KEY)).toBe(raw);
  });
});

describe("corrupt data", () => {
  const cases: Array<[string, string, string]> = [
    ["broken JSON", "{oops", "unreadable"],
    ["a scalar", "42", "bad-envelope"],
    ["a null payload", envelope(3, null), "invalid-data"],
    ["an array payload", envelope(3, [1, 2]), "invalid-data"],
    ["a v1 null payload", envelope(1, null), "migration-failed"],
  ];

  it.each(cases)("recovers from %s and keeps a backup", async (_label, raw, reason) => {
    const adapter = createMemoryAdapter({ [SAVE_KEY]: raw });
    const store = createChessStore(adapter);
    const result = await store.load();
    expect(result.reason).toBe(reason);
    expect(store.get()).toEqual(defaultSave());
    expect(await store.readBackup()).toBe(raw);
  });

  it("coerces wrong field types inside a valid envelope instead of discarding the save", async () => {
    const data = {
      ...defaultSave(),
      rating: 5,
      onboardingDone: 1,
      puzzles: { "c1-01": { stars: 3 } },
    };
    const store = createChessStore(createMemoryAdapter({ [SAVE_KEY]: envelope(3, data) }));
    const result = await store.load();
    expect(result.status).toBe("loaded");
    expect(store.get().rating.rating).toBe(800);
    expect(store.get().onboardingDone).toBe(false);
    expect(store.get().puzzles["c1-01"]?.stars).toBe(3);
  });
});
