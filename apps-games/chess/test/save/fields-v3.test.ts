import { chess960Fen } from "@web-games/chess-core";
import { createMemoryAdapter } from "@web-games/kit";
import { describe, expect, it } from "vitest";
import { defaultSave, validateSave } from "../../src/save/schema";
import { createChessStore } from "../../src/save/store";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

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
  clock: null,
  faceToFace: false,
  ...overrides,
});

describe("new fields round trip through save and load", () => {
  it("keeps every new field", async () => {
    const adapter = createMemoryAdapter();
    const first = createChessStore(adapter, { delayMs: 0 });
    await first.load();
    const fen960 = chess960Fen(100);
    const next = validateSave({
      settings: { showEvalBar: true },
      crowns: { pip: { tier: "platinum", gold: 0 }, ravi: { tier: "gold", gold: 2 } },
      lastGameConfig: {
        mode: "pass",
        opponent: null,
        side: "white",
        time: { white: { baseMs: 60_000, incMs: 0 }, black: { baseMs: 300_000, incMs: 2000 } },
        pass: {
          names: ["Asha", "Ben"],
          flipAfterTurn: false,
          startMode: "handicap",
          handicap: { white: ["a1", "h1"], black: ["d8"] },
        },
      },
      training: {
        classicBest: { easy: 100, hard: 64 },
        progressive: { step: 3, best: 5, lowStreak: 1 },
        daily: {
          lastPlayedDate: "20261212",
          results: { "20261212": { accuracy: 80, durationMs: 41_000 } },
          streak: 2,
          pendingSubmissions: [
            {
              date: "20261212",
              placement: "4k3/8/8/8/8/8/8/4K3",
              durationMs: 41_000,
              generatorVersion: 1,
            },
          ],
        },
      },
      game: {
        mode: "pass",
        opponent: null,
        playerColor: 0,
        initialFen: fen960,
        moves: [],
        hintsUsed: 0,
        takebacks: 0,
        seed: 5,
        startedOn: "2026-12-13",
        clock: null,
        faceToFace: false,
        playerNames: ["Asha", "Ben"],
        startMode: "chess960",
        flipAfterTurn: true,
        timeSetting: { baseMs: 600_000, incMs: 0 },
      },
    });
    first.update(() => next);
    await first.flush();
    const second = createChessStore(adapter);
    await second.load();
    expect(second.get()).toEqual(next);
    expect(second.get().settings.showEvalBar).toBe(true);
    expect(second.get().crowns.ravi).toEqual({ tier: "gold", gold: 2 });
    expect(second.get().lastGameConfig?.pass?.handicap).toEqual({
      white: ["a1", "h1"],
      black: ["d8"],
    });
    expect(second.get().game?.startMode).toBe("chess960");
    expect(second.get().game?.playerNames).toEqual(["Asha", "Ben"]);
    expect(second.get().training.daily.pendingSubmissions).toHaveLength(1);
    expect(validateSave(JSON.parse(JSON.stringify(second.get())))).toEqual(second.get());
  });

  it("keeps assisted on a game against the computer", () => {
    const game = validateSave({
      game: { ...v2Game({ mode: "ai", opponent: "pip", faceToFace: false }), assisted: true },
    }).game;
    expect(game?.assisted).toBe(true);
    expect(game).not.toHaveProperty("playerNames");
  });
});

describe("new fields are validated and clamped", () => {
  const config = (extra: Record<string, unknown>) =>
    validateSave({
      lastGameConfig: { mode: "pass", opponent: null, side: "white", time: null, ...extra },
    }).lastGameConfig;

  it("trims names, clamps them to 16 characters and falls back", () => {
    const pass = config({
      pass: { names: ["  Asha  ", "x".repeat(40)], startMode: "standard" },
    })?.pass;
    expect(pass?.names[0]).toBe("Asha");
    expect(pass?.names[1]).toBe("x".repeat(16));
    const empty = config({ pass: { names: ["   ", 7] } })?.pass;
    expect(empty?.names).toEqual(["Player 1", "Player 2"]);
    expect(config({ pass: { names: "Asha" } })?.pass?.names).toEqual(["Player 1", "Player 2"]);
    expect(config({ pass: { names: ["a\u0000b\nc", "  "] } })?.pass?.names[0]).toBe("a b c");
  });

  it("clamps game names the same way", () => {
    const game = validateSave({
      game: v2Game({ playerNames: [" Zed ", "y".repeat(30)] }),
    }).game;
    expect(game?.playerNames).toEqual(["Zed", "y".repeat(16)]);
  });

  it("drops bad handicap squares and squares on the wrong side", () => {
    const pass = config({
      pass: {
        startMode: "handicap",
        handicap: { white: ["a1", "e1", "a7", "zz", 5, "a1"], black: ["a8", "e8", "h2", "h8"] },
      },
    })?.pass;
    expect(pass?.handicap).toEqual({ white: ["a1"], black: ["a8", "h8"] });
  });

  it("only keeps handicap and Chess960 data for their own start mode", () => {
    const standard = config({ pass: { startMode: "standard", handicap: { white: ["a1"] } } });
    expect(standard?.pass).not.toHaveProperty("handicap");
    expect(standard?.pass).not.toHaveProperty("chess960Id");
    expect(config({ pass: { startMode: "handicap" } })?.pass?.handicap).toEqual({
      white: [],
      black: [],
    });
    expect(config({ pass: { startMode: "chess960", chess960Id: 959 } })?.pass?.chess960Id).toBe(
      959,
    );
    expect(config({ pass: { startMode: "chess960", chess960Id: 960 } })?.pass?.chess960Id).toBe(
      "random",
    );
    expect(
      config({ pass: { startMode: "chess960", chess960Id: "random" } })?.pass?.chess960Id,
    ).toBe("random");
    expect(config({ pass: { startMode: "bogus" } })?.pass?.startMode).toBe("standard");
  });

  it("keeps a random side and drops configs it cannot trust", () => {
    const ai = validateSave({
      lastGameConfig: { mode: "ai", opponent: "ingrid", side: "random", time: null },
    }).lastGameConfig;
    expect(ai).toEqual({ mode: "ai", opponent: "ingrid", side: "random", time: null });
    for (const bad of [
      null,
      "x",
      { mode: "ai", opponent: "nobody", side: "white" },
      { mode: "online", opponent: "pip" },
      { mode: "ai" },
    ]) {
      expect(validateSave({ lastGameConfig: bad }).lastGameConfig).toBeNull();
    }
  });

  it("reads a split clock and ignores a broken one", () => {
    const split = {
      white: { baseMs: 60_000, incMs: 0 },
      black: { baseMs: 180_000, incMs: 2000 },
    };
    expect(config({ time: split })?.time).toEqual(split);
    expect(config({ time: { white: { baseMs: 60_000, incMs: 0 } } })?.time).toBeNull();
    expect(config({ time: "5+0" })?.time).toBeNull();
  });

  it("cleans crowns", () => {
    const { crowns } = validateSave({
      crowns: {
        pip: { tier: "gold", gold: 9 },
        odette: { tier: "platinum", gold: 3 },
        ravi: { tier: "none", gold: 0 },
        ingrid: { tier: "silver" },
        cordelia: { tier: "gold", gold: 0 },
        nobody: { tier: "platinum", gold: 0 },
      },
    });
    expect(crowns).toEqual({
      pip: { tier: "gold", gold: 0 },
      odette: { tier: "platinum", gold: 0 },
      cordelia: { tier: "gold", gold: 0 },
    });
    expect(validateSave({ crowns: [1] }).crowns).toEqual({});
  });

  it("cleans training data", () => {
    const results: Record<string, unknown> = {};
    for (let day = 1; day <= 40; day++) {
      const date = `2026${day <= 31 ? "12" : "11"}${String(day <= 31 ? day : day - 31).padStart(2, "0")}`;
      results[date] = { accuracy: 50, durationMs: 1000 };
    }
    results["20261399"] = { accuracy: 50, durationMs: 1 };
    const { training } = validateSave({
      training: {
        classicBest: { easy: 140, medium: -3, hard: 55.5, master: 90, bogus: 5 },
        progressive: { step: 99, best: 2, lowStreak: -1 },
        daily: {
          lastPlayedDate: "2026-12-12",
          results: { ...results, "2026-12-12": { accuracy: 250, durationMs: -5 } },
          streak: 4,
          pendingSubmissions: [
            {
              date: "20261212",
              placement: "4k3/8/8/8/8/8/8/4K3",
              durationMs: 5,
              generatorVersion: 1,
            },
            {
              date: "20261212",
              placement: "4k3/8/8/8/8/8/8/4K3",
              durationMs: 9,
              generatorVersion: 1,
            },
            { date: "20261211", placement: "nonsense", durationMs: 5, generatorVersion: 1 },
            { date: "nope", placement: "4k3/8/8/8/8/8/8/4K3", durationMs: 5, generatorVersion: 1 },
          ],
        },
      },
    });
    expect(training.classicBest).toEqual({ master: 90 });
    expect(training.progressive.step).toBeLessThanOrEqual(training.progressive.best);
    expect(training.progressive.lowStreak).toBe(0);
    expect(Object.keys(training.daily.results)).toHaveLength(30);
    expect(training.daily.results["20261399"]).toBeUndefined();
    expect(training.daily.results["20261212"]).toEqual({ accuracy: 0, durationMs: 0 });
    expect(training.daily.lastPlayedDate).toBe("20261212");
    expect(training.daily.pendingSubmissions).toHaveLength(1);
    expect(training.daily.pendingSubmissions[0]?.durationMs).toBe(5);
  });

  it("falls back to defaults for junk in every new field", () => {
    const save = validateSave({
      settings: { showEvalBar: "yes" },
      crowns: "x",
      lastGameConfig: 4,
      training: [1, 2],
    });
    expect(save.settings.showEvalBar).toBe(false);
    expect(save.crowns).toEqual({});
    expect(save.lastGameConfig).toBeNull();
    expect(save.training).toEqual(defaultSave().training);
  });
});
