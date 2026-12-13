import { buildHistoryRecord, createGame, type HistoryRecord } from "@web-games/chess-core";
import { createMemoryAdapter } from "@web-games/kit";
import { describe, expect, it } from "vitest";
import { MIGRATIONS, migrateSaveData, migrateV2ToV3 } from "../../src/save/migrations";
import { defaultSave, saveSchema } from "../../src/save/schema";
import { createChessStore } from "../../src/save/store";
import { SAVE_KEY, SAVE_VERSION } from "../../src/save/types";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const envelope = (v: number, data: unknown): string => JSON.stringify({ v, data });

const record = (): HistoryRecord => {
  const game = createGame();
  game.play("e4");
  game.play("e5");
  return buildHistoryRecord(game, {
    id: "g1",
    date: { year: 2026, month: 12, day: 1 },
    opponent: "odette",
    playerColor: 0,
    result: "1/2-1/2",
  });
};

const CLOCK = {
  control: { baseMs: 300_000, incMs: 3000 },
  remaining: [250_000, 270_000],
  turn: 0,
  since: null,
  flagged: null,
};

const v2Game = (overrides: Record<string, unknown> = {}) => ({
  mode: "pass",
  opponent: null,
  playerColor: 0,
  initialFen: START,
  moves: ["e4", "e5", "Nf3"],
  hintsUsed: 0,
  takebacks: 2,
  seed: 77,
  startedOn: "2026-12-11",
  clock: CLOCK,
  faceToFace: true,
  ...overrides,
});

/** A full version 2 payload: exactly the fields version 2 wrote, nothing newer. */
const v2Save = (game: unknown = v2Game()) => {
  const base = defaultSave();
  const { crowns: _c, lastGameConfig: _l, training: _t, ...rest } = base;
  const { showEvalBar: _s, ...settings } = base.settings;
  return {
    ...rest,
    settings: { ...settings, boardTheme: "shatranj", flipBoard: false, appDesign: "studio" },
    rating: { rating: 1210, ratedGames: 14, peak: 1300 },
    stats: {
      ...base.stats,
      passGames: 9,
      longestGame: 61,
      fastestWin: 17,
      byOpponent: { ...base.stats.byOpponent, odette: { wins: 4, draws: 1, losses: 2 } },
    },
    puzzles: { "c1-01": { stars: 3, bestSeconds: 9.5, attempts: 2, wrongMoves: 1 } },
    daily: {
      streak: {
        ...base.daily.streak,
        current: 3,
        longest: 5,
        lastDay: "2026-12-12",
        medallions: [3],
      },
      results: { "2026-12-12": { stars: 2, seconds: 40, kind: "daily" } },
    },
    history: [record()],
    onboardingDone: true,
    game,
  };
};

const loadV2 = async (payload: unknown) => {
  const adapter = createMemoryAdapter({ [SAVE_KEY]: envelope(2, payload) });
  const store = createChessStore(adapter);
  const result = await store.load();
  return { store, result, adapter };
};

describe("save version 3 registration", () => {
  it("is current, with a v2 step", () => {
    expect(SAVE_VERSION).toBe(3);
    expect(Object.keys(MIGRATIONS).map(Number)).toEqual([0, 1, 2]);
    expect(Object.keys(saveSchema.migrations ?? {}).map(Number)).toEqual([1, 2]);
  });

  it("gives new saves the new defaults", () => {
    const save = defaultSave();
    expect(save.settings.showEvalBar).toBe(false);
    expect(save.crowns).toEqual({});
    expect(save.lastGameConfig).toBeNull();
    expect(save.training).toEqual({
      classicBest: {},
      progressive: { step: 0, best: 0, lowStreak: 0 },
      daily: { lastPlayedDate: null, results: {}, streak: 0, pendingSubmissions: [] },
    });
  });
});

describe("a v2 save with a Pass and Play game loses nothing", () => {
  it("migrates on load, keeps every v2 field and adds the new defaults", async () => {
    const source = v2Save();
    const { store, result, adapter } = await loadV2(source);
    expect(result.status).toBe("migrated");
    expect(result.fromVersion).toBe(2);
    const save = store.get();
    expect(save.settings).toEqual({ ...source.settings, showEvalBar: false });
    expect(save.rating).toEqual(source.rating);
    expect(save.stats).toEqual(source.stats);
    expect(save.puzzles).toEqual(source.puzzles);
    expect(save.daily).toEqual(source.daily);
    expect(save.history).toEqual(source.history);
    expect(save.unlocked).toEqual(source.unlocked);
    expect(save.onboardingDone).toBe(true);
    expect(save.crowns).toEqual({});
    expect(save.lastGameConfig).toBeNull();
    expect(save.training).toEqual(defaultSave().training);
    expect(JSON.parse(adapter.entries.get(SAVE_KEY) ?? "").v).toBe(3);
  });

  it("resumes the in-progress game: moves, clock and counters intact, face to face kept", async () => {
    const { store } = await loadV2(v2Save());
    expect(store.get().game).toEqual({
      ...v2Game(),
      faceToFace: true,
      flipAfterTurn: false,
      playerNames: ["Player 1", "Player 2"],
      startMode: "standard",
    });
  });

  it("maps a game that was not face to face to flipAfterTurn true", async () => {
    const { store } = await loadV2(v2Save(v2Game({ faceToFace: false })));
    expect(store.get().game?.faceToFace).toBe(false);
    expect(store.get().game?.flipAfterTurn).toBe(true);
  });

  it("migrates the raw payload without dropping unknown-to-v3 data", () => {
    const migrated = migrateV2ToV3(v2Save()) as Record<string, unknown>;
    expect((migrated.game as Record<string, unknown>).flipAfterTurn).toBe(false);
    expect((migrated.game as Record<string, unknown>).faceToFace).toBe(true);
    expect(migrateSaveData(v2Save(), 2)).toEqual(migrated);
    expect(() => migrateV2ToV3("garbage")).toThrow();
  });

  it("resumes a v2 game against the computer without adding assisted or pass fields", async () => {
    const ai = v2Game({ mode: "ai", opponent: "ravi", faceToFace: false, clock: null });
    const { store } = await loadV2(v2Save(ai));
    const game = store.get().game;
    expect(game).toEqual({ ...ai, faceToFace: false });
    expect(game).not.toHaveProperty("assisted");
    expect(game).not.toHaveProperty("flipAfterTurn");
  });

  it("keeps a null game", async () => {
    const { store } = await loadV2(v2Save(null));
    expect(store.get().game).toBeNull();
  });
});
