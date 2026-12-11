import {
  buildHistoryRecord,
  createGame,
  type HistoryRecord,
  MEDALLIONS,
} from "@web-games/chess-core";
import { describe, expect, it } from "vitest";
import {
  defaultSave,
  parseSave,
  SAVE_KEY,
  SAVE_VERSION,
  saveSchema,
  validateSave,
} from "../../src/save/schema";
import type { ChessSave } from "../../src/save/types";

const sampleRecord = (id: string): HistoryRecord => {
  const game = createGame();
  game.play("e4");
  game.play("e5");
  return buildHistoryRecord(game, {
    id,
    date: { year: 2026, month: 12, day: 1 },
    opponent: "odette",
    playerColor: 0,
    result: "1/2-1/2",
  });
};

const richSave = (): ChessSave => ({
  ...defaultSave(),
  rating: { rating: 1043, ratedGames: 31, peak: 1100 },
  puzzles: {
    "c1-01": { stars: 3, bestSeconds: 12.5, attempts: 2, wrongMoves: 1 },
    "c1-02": { stars: 2, bestSeconds: null, attempts: 1, wrongMoves: 0 },
  },
  daily: {
    streak: {
      current: 4,
      longest: 9,
      lastDay: "2026-12-09",
      freezes: 1,
      freezeWeek: 1100,
      medallions: [3, 7],
    },
    results: { "2026-12-09": { stars: 2, seconds: 61, kind: "daily" } },
  },
  history: [sampleRecord("a"), sampleRecord("b")],
  game: {
    mode: "ai",
    opponent: "ravi",
    playerColor: 1,
    initialFen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
    moves: ["e4", "e5", "Nf3"],
    hintsUsed: 1,
    takebacks: 2,
    seed: 777,
    startedOn: "2026-12-10",
    clock: null,
    faceToFace: false,
  },
  onboardingDone: true,
});

describe("defaults", () => {
  it("builds the first-run save", () => {
    const save = defaultSave();
    expect(save.rating).toEqual({ rating: 800, ratedGames: 0, peak: 800 });
    expect(save.settings).toMatchObject({
      sound: true,
      appTheme: "shatranj",
      boardTheme: "shatranj",
      pieceSet: "royale",
      showLegalMoves: true,
      confirmMoves: false,
      autoQueen: false,
      flipBoard: true,
    });
    expect(save.unlocked).toEqual({
      chapters: [1],
      boards: [
        "shatranj",
        "tournament-green",
        "tournament-hall",
        "midnight-arena",
        "paper-edition",
        "walnut-ivory",
      ],
      pieces: [
        "royale",
        "club",
        "tournament-hall",
        "midnight-arena",
        "paper-edition",
        "ivory-ebony",
      ],
    });
    expect(save.game).toBeNull();
    expect(save.history).toEqual([]);
    expect(save.onboardingDone).toBe(false);
  });

  it("returns a fresh object every time", () => {
    expect(defaultSave()).not.toBe(defaultSave());
    expect(defaultSave().settings).not.toBe(defaultSave().settings);
  });

  it("registers the namespace constants", () => {
    expect(SAVE_KEY).toBe("chess.save");
    expect(SAVE_VERSION).toBe(2);
    expect(saveSchema.key).toBe("chess.save");
    expect(saveSchema.version).toBe(2);
  });

  it("is a fixed point of validateSave", () => {
    expect(validateSave(defaultSave())).toEqual(defaultSave());
    expect(validateSave({})).toEqual(defaultSave());
  });
});

describe("round trip", () => {
  it("keeps a full save unchanged through JSON and validation", () => {
    const save = richSave();
    const back = validateSave(JSON.parse(JSON.stringify(save)));
    expect(back.rating).toEqual(save.rating);
    expect(back.puzzles).toEqual(save.puzzles);
    expect(back.daily).toEqual(save.daily);
    expect(back.history).toEqual(save.history);
    expect(back.game).toEqual(save.game);
    expect(back.onboardingDone).toBe(true);
    expect(validateSave(back)).toEqual(back);
  });
});

describe("field by field fallback", () => {
  it("rejects data that is not an object", () => {
    for (const bad of [null, 5, "x", [], undefined, true]) expect(parseSave(bad)).toBeNull();
  });

  it("falls back to defaults for each wrong type without touching the rest", () => {
    const save = richSave();
    const damaged = {
      ...save,
      rating: "high",
      stats: 7,
      settings: { ...save.settings, sound: "yes", haptics: false },
      onboardingDone: "true",
    };
    const back = validateSave(damaged);
    expect(back.rating).toEqual(defaultSave().rating);
    expect(back.stats).toEqual(defaultSave().stats);
    expect(back.settings.sound).toBe(true);
    expect(back.settings.haptics).toBe(false);
    expect(back.onboardingDone).toBe(false);
    expect(back.puzzles).toEqual(save.puzzles);
    expect(back.history).toEqual(save.history);
  });

  it("clamps and repairs numeric fields", () => {
    const back = validateSave({
      rating: { rating: -50, ratedGames: -3, peak: 10 },
      stats: {
        byOpponent: { pip: { wins: -1, draws: 2.5, losses: "x" }, odette: { wins: 4 } },
        passGames: -1,
        longestGame: "long",
        fastestWin: 0,
      },
    });
    expect(back.rating).toEqual({ rating: 800, ratedGames: 0, peak: 800 });
    expect(back.stats.byOpponent.pip).toEqual({ wins: 0, draws: 0, losses: 0 });
    expect(back.stats.byOpponent.odette).toEqual({ wins: 4, draws: 0, losses: 0 });
    expect(back.stats.passGames).toBe(0);
    expect(back.stats.fastestWin).toBeNull();
    expect(validateSave({ rating: { rating: 900, peak: 500 } }).rating.peak).toBe(900);
  });

  it("drops unknown puzzles and invalid puzzle entries", () => {
    const back = validateSave({
      puzzles: {
        "c1-01": { stars: 3, bestSeconds: -4, attempts: 2 },
        "c9-99": { stars: 3 },
        "c1-02": { stars: 8 },
        "c1-03": "nope",
      },
    });
    expect(Object.keys(back.puzzles).sort()).toEqual(["c1-01", "c1-02", "c1-03"]);
    expect(back.puzzles["c1-01"]).toEqual({
      stars: 3,
      bestSeconds: null,
      attempts: 2,
      wrongMoves: 0,
    });
    expect(back.puzzles["c1-02"]?.stars).toBe(0);
    expect(back.puzzles["c1-03"]?.stars).toBe(0);
  });

  it("drops daily results with bad dates or no stars", () => {
    const back = validateSave({
      daily: {
        results: {
          "2026-02-30": { stars: 3, seconds: 5, kind: "daily" },
          "2026-12-01": { stars: 0, seconds: 5, kind: "daily" },
          "2026-12-02": { stars: 2, seconds: "x", kind: "weird" },
        },
      },
    });
    expect(back.daily.results).toEqual({ "2026-12-02": { stars: 2, seconds: 0, kind: "daily" } });
  });

  it("repairs the streak: limits, medallions and unreadable dates", () => {
    const back = validateSave({
      daily: {
        streak: {
          current: 5,
          longest: 2,
          lastDay: "2026-12-09",
          freezes: 4,
          freezeWeek: 1.5,
          medallions: [3, 99, "7", 3],
        },
      },
    });
    expect(back.daily.streak).toMatchObject({
      current: 5,
      longest: 5,
      freezes: 0,
      freezeWeek: null,
    });
    expect(back.daily.streak.medallions).toEqual([3]);
    const noDate = validateSave({ daily: { streak: { current: 5, lastDay: "soon" } } });
    expect(noDate.daily.streak.current).toBe(0);
    expect(noDate.daily.streak.lastDay).toBeNull();
  });

  it("backfills medallions that the longest streak already earned", () => {
    const back = validateSave({ daily: { streak: { current: 0, longest: 31, lastDay: null } } });
    expect(back.daily.streak.medallions).toEqual(
      MEDALLIONS.filter((medallion) => medallion.days <= 31).map((medallion) => medallion.days),
    );
  });
});

describe("unlocks and themes", () => {
  const stars = (count: number) => {
    const puzzles: Record<string, { stars: number }> = {};
    for (let index = 1; index <= count; index++) {
      puzzles[`c${Math.ceil(index / 15)}-${String(((index - 1) % 15) + 1).padStart(2, "0")}`] = {
        stars: 1,
      };
    }
    return puzzles;
  };

  it("derives unlocks from the stars and never drops stored ones", () => {
    const low = validateSave({ puzzles: stars(0), unlocked: { boards: ["slate-brass"] } });
    expect(low.unlocked.boards).toEqual([
      "shatranj",
      "tournament-green",
      "tournament-hall",
      "midnight-arena",
      "paper-edition",
      "walnut-ivory",
      "slate-brass",
    ]);
    const high = validateSave({ puzzles: stars(30) });
    expect(high.unlocked.chapters).toEqual([1, 2]);
    expect(high.unlocked.boards).toEqual([
      "shatranj",
      "tournament-green",
      "tournament-hall",
      "midnight-arena",
      "paper-edition",
      "walnut-ivory",
      "felt-parchment",
    ]);
    expect(high.unlocked.pieces).toEqual([
      "royale",
      "club",
      "tournament-hall",
      "midnight-arena",
      "paper-edition",
      "ivory-ebony",
      "boxwood-rosewood",
    ]);
  });

  it("falls back to the default theme when the selected one is locked", () => {
    const locked = validateSave({ settings: { boardTheme: "midnight-study", pieceSet: "glass" } });
    expect(locked.settings.boardTheme).toBe("shatranj");
    expect(locked.settings.pieceSet).toBe("royale");
    const open = validateSave({
      puzzles: stars(40),
      settings: { boardTheme: "slate-brass", pieceSet: "boxwood-rosewood" },
    });
    expect(open.settings.boardTheme).toBe("slate-brass");
    expect(open.settings.pieceSet).toBe("boxwood-rosewood");
  });
});
