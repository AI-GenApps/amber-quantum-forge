import { createMemoryAdapter } from "@web-games/kit";
import { describe, expect, it } from "vitest";
import { MIGRATIONS, migrateSaveData, migrateV1ToV2 } from "../../src/save/migrations";
import { defaultSave, saveSchema, validateSave } from "../../src/save/schema";
import { createChessStore } from "../../src/save/store";
import { SAVE_KEY, SAVE_VERSION } from "../../src/save/types";

const envelope = (v: number, data: unknown): string => JSON.stringify({ v, data });

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

const V1_GAME = {
  mode: "pass",
  opponent: null,
  playerColor: 0,
  initialFen: START,
  moves: ["e4", "e5"],
  hintsUsed: 0,
  takebacks: 1,
  seed: 9,
  startedOn: "2026-12-10",
};

const v1Save = (overrides: Record<string, unknown> = {}) => {
  const base = defaultSave();
  return {
    ...base,
    settings: { ...base.settings, flipBoard: false, boardTheme: "shatranj" },
    ...overrides,
  };
};

describe("save version 2", () => {
  it("is registered as the current version with a v1 step", () => {
    expect(SAVE_VERSION).toBe(3);
    expect(saveSchema.version).toBe(3);
    expect(Object.keys(MIGRATIONS).map(Number)).toEqual([0, 1, 2]);
    expect(Object.keys(saveSchema.migrations ?? {}).map(Number)).toEqual([1, 2]);
  });

  it("turns the board by default for new saves", () => {
    expect(defaultSave().settings.flipBoard).toBe(true);
  });
});

describe("migrateV1ToV2", () => {
  it("makes turning the board the default, replacing the old off default", () => {
    const migrated = validateSave(migrateV1ToV2(v1Save()));
    expect(migrated.settings.flipBoard).toBe(true);
  });

  it("keeps every other setting and all progress", () => {
    const before = v1Save({
      rating: { rating: 1500, ratedGames: 12, peak: 1600 },
      onboardingDone: true,
    });
    const after = validateSave(migrateV1ToV2(before));
    expect(after.rating).toEqual({ rating: 1500, ratedGames: 12, peak: 1600 });
    expect(after.onboardingDone).toBe(true);
    expect(after.settings).toEqual({ ...before.settings, flipBoard: true });
  });

  it("gives a game in progress no clock and face to face off", () => {
    const after = validateSave(migrateV1ToV2(v1Save({ game: V1_GAME })));
    expect(after.game).toMatchObject({ moves: ["e4", "e5"], takebacks: 1, mode: "pass" });
    expect(after.game?.clock).toBeNull();
    expect(after.game?.faceToFace).toBe(false);
  });

  it("keeps a missing game missing", () => {
    expect(validateSave(migrateV1ToV2(v1Save({ game: null }))).game).toBeNull();
    expect(migrateV1ToV2({})).toMatchObject({ game: null });
  });

  it("rejects data that is not an object so the loader can recover", () => {
    expect(() => migrateV1ToV2(null)).toThrow();
    expect(() => migrateV1ToV2("x")).toThrow();
  });

  it("is applied by the version loop from v1 and from v0", () => {
    expect(migrateSaveData(v1Save(), 1)).toEqual(migrateV1ToV2(v1Save()));
    const fromV0 = migrateSaveData({ rating: 900 }, 0) as { settings: { flipBoard: boolean } };
    expect(fromV0.settings.flipBoard).toBe(true);
  });
});

describe("loading a v1 save", () => {
  it("migrates on load and writes the current envelope back", async () => {
    const adapter = createMemoryAdapter({ [SAVE_KEY]: envelope(1, v1Save({ game: V1_GAME })) });
    const store = createChessStore(adapter);
    const result = await store.load();
    expect(result.status).toBe("migrated");
    expect(result.fromVersion).toBe(1);
    expect(store.get().settings.flipBoard).toBe(true);
    expect(store.get().game?.clock).toBeNull();
    expect(JSON.parse(adapter.entries.get(SAVE_KEY) ?? "").v).toBe(3);
  });

  it("recovers to defaults when a v1 payload cannot migrate", async () => {
    const raw = envelope(1, "garbage");
    const store = createChessStore(createMemoryAdapter({ [SAVE_KEY]: raw }));
    const result = await store.load();
    expect(result.status).toBe("recovered");
    expect(store.get()).toEqual(defaultSave());
    expect(await store.readBackup()).toBe(raw);
  });
});

describe("a saved clock", () => {
  const clock = {
    control: { baseMs: 180_000, incMs: 2000 },
    remaining: [150_000, 120_500],
    turn: 1,
    since: null,
    flagged: null,
  };

  it("survives a save and load round trip", async () => {
    const adapter = createMemoryAdapter();
    const first = createChessStore(adapter, { delayMs: 0 });
    await first.load();
    first.update((save) => ({
      ...save,
      game: {
        ...validateSave({ game: { ...V1_GAME, moves: ["e4"] } }).game,
        clock,
        faceToFace: true,
        flipAfterTurn: false,
      } as never,
    }));
    await first.flush();
    const second = createChessStore(adapter);
    await second.load();
    expect(second.get().game?.clock).toEqual(clock);
    expect(second.get().game?.faceToFace).toBe(true);
  });

  it("drops a clock that is malformed or already flagged", () => {
    const read = (value: unknown) => validateSave({ game: { ...V1_GAME, clock: value } }).game;
    expect(read(clock)?.clock).toEqual(clock);
    expect(read({ ...clock, remaining: [1] })?.clock).toBeNull();
    expect(read({ ...clock, control: null })?.clock).toBeNull();
    expect(read({ ...clock, flagged: 0 })?.clock).toBeNull();
  });

  it("only keeps face to face for pass and play", () => {
    const ai = { ...V1_GAME, mode: "ai", opponent: "pip", faceToFace: true };
    expect(validateSave({ game: ai }).game?.faceToFace).toBe(false);
    expect(validateSave({ game: { ...V1_GAME, faceToFace: true } }).game?.faceToFace).toBe(true);
    expect(validateSave({ game: { ...V1_GAME, faceToFace: "yes" } }).game?.faceToFace).toBe(false);
  });
});
