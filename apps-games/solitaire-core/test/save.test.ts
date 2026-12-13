import { describe, expect, it } from "vitest";
import { encodeMoves } from "../src/codec";
import { drawMove } from "../src/moves";
import {
  defaultSave,
  MIGRATIONS,
  migrateSaveData,
  migrateV1ToV2,
  parseSave,
  readSavedGame,
  SAVE_KEY,
  SAVE_VERSION,
  saveSchema,
  validateSave,
} from "../src/save";
import { solveDeal } from "../src/solver";
import { defaultOptions } from "../src/types";

const V1 = {
  settings: { sound: false },
  stats: {
    klondike: {
      played: 10,
      won: 4,
      streak: 2,
      bestStreak: 3,
      bestSeconds: 90,
      bestMoves: 80,
      bestScore: 410,
    },
    spider: { played: 2, won: 0 },
  },
  daily: { streak: { current: 4, longest: 9, lastDay: "2026-12-12" } },
  games: { klondike: null },
  onboardingDone: true,
};

describe("save schema", () => {
  it("exposes a versioned schema shaped for the kit", () => {
    expect(saveSchema.key).toBe(SAVE_KEY);
    expect(saveSchema.version).toBe(SAVE_VERSION);
    expect(Object.keys(saveSchema.migrations).map(Number)).toEqual(
      Array.from({ length: SAVE_VERSION - 1 }, (_, i) => i + 1),
    );
    expect(saveSchema.defaults()).toEqual(defaultSave());
  });

  it("round-trips the defaults through the validator unchanged", () => {
    expect(validateSave(defaultSave())).toEqual(defaultSave());
    expect(parseSave(JSON.parse(JSON.stringify(defaultSave())))).toEqual(defaultSave());
  });

  it("rejects non-objects and repairs junk fields", () => {
    expect(parseSave(null)).toBeNull();
    expect(parseSave([])).toBeNull();
    expect(parseSave("x")).toBeNull();
    const repaired = validateSave({
      settings: {
        sound: "yes",
        hintLevel: "loud",
        klondikeDraw: 2,
        spiderSuits: 3,
        lastVariant: "chess",
      },
      stats: {
        klondike: { played: -4 },
        "klondike-d1": { played: 3, won: 9, bestStreak: 2, currentStreak: 7 },
        junk: {},
      },
      stars: { "klondike-d1:4": 3, "klondike-d1:x": 3, "klondike-d1:5": 9, "nope:1": 2 },
      celebratedStars: 500,
    });
    expect(repaired.settings.sound).toBe(true);
    expect(repaired.settings.hintLevel).toBe("full");
    expect(repaired.settings.klondikeDraw).toBe(1);
    expect(repaired.settings.spiderSuits).toBe(1);
    expect(repaired.settings.lastVariant).toBe("klondike");
    expect(Object.keys(repaired.stats)).toEqual(["klondike-d1"]);
    expect(repaired.stats["klondike-d1"]).toMatchObject({ played: 3, won: 3, currentStreak: 2 });
    expect(repaired.stars).toEqual({ "klondike-d1:4": 3 });
    expect(repaired.celebratedStars).toBe(3);
  });

  it("only keeps cosmetics the stars have unlocked", () => {
    const locked = validateSave({
      settings: { cardBack: "constellation", tableTheme: "walnut-dusk", cardFace: "four-colour" },
    });
    expect(locked.settings.cardBack).toBe("brass-lattice");
    expect(locked.settings.tableTheme).toBe("lamplit-teal");
    expect(locked.settings.cardFace).toBe("four-colour");
    const stars: Record<string, number> = {};
    for (let seed = 0; seed < 40; seed++) stars[`freecell:${seed}`] = 3;
    const open = validateSave({
      settings: { cardBack: "tidepool", tableTheme: "slate-linen" },
      stars,
    });
    expect(open.settings.cardBack).toBe("tidepool");
    expect(open.settings.tableTheme).toBe("slate-linen");
  });

  it("repairs daily results and streaks", () => {
    const fixed = validateSave({
      daily: {
        streak: {
          current: 5,
          longest: 2,
          lastDay: "2026-13-40",
          freezes: 4,
          medallions: [3, 9999999, 3, 0],
        },
        results: {
          "2026-12-01|klondike": { stars: 2, seconds: 50, moves: 40, kind: "archive" },
          "2026-12-01|chess": { stars: 2 },
          "bad|klondike": { stars: 2 },
          "2026-12-02|spider": { stars: 0 },
        },
      },
    });
    expect(fixed.daily.streak.lastDay).toBeNull();
    expect(fixed.daily.streak.longest).toBe(5);
    expect(fixed.daily.streak.freezes).toBe(1);
    expect(fixed.daily.streak.medallions).toEqual([3]);
    expect(Object.keys(fixed.daily.results)).toEqual(["2026-12-01|klondike"]);
  });
});

describe("save migrations", () => {
  it("upgrades v1 stats to option-keyed v2 stats", () => {
    const next = validateSave(migrateSaveData(V1, 1, 2));
    expect(next.stats["klondike-d1"]).toMatchObject({
      played: 10,
      won: 4,
      currentStreak: 2,
      bestStreak: 3,
      bestSeconds: 90,
      fewestMoves: 80,
      bestScore: 410,
    });
    expect(next.stats["spider-s1"]).toMatchObject({ played: 2, won: 0 });
    expect(next.daily.streak).toMatchObject({ current: 4, longest: 9, lastDay: "2026-12-12" });
    expect(next.settings.sound).toBe(false);
    expect(next.onboardingDone).toBe(true);
    expect(next.stars).toEqual({});
  });

  it("does not mutate its input", () => {
    const before = JSON.stringify(V1);
    migrateV1ToV2(V1);
    expect(JSON.stringify(V1)).toBe(before);
  });

  it("throws on a non-object and on a missing step", () => {
    expect(() => migrateV1ToV2("x")).toThrow(TypeError);
    expect(() => migrateSaveData({}, 0, 2)).toThrow(RangeError);
    expect(Object.keys(MIGRATIONS)).toEqual(["1"]);
  });

  it("is a no-op when already current", () => {
    const data = { a: 1 };
    expect(migrateSaveData(data, SAVE_VERSION)).toBe(data);
  });
});

describe("saved games", () => {
  const deal = { options: defaultOptions("freecell"), seed: 4 };
  const solved = solveDeal(deal);
  const partial = encodeMoves(solved.moves.slice(0, 10));

  it("keeps a valid in-progress game", () => {
    const game = readSavedGame(
      {
        key: "freecell",
        seed: 4,
        moves: partial,
        seconds: 12,
        hints: 1,
        undos: 2,
        dailyDate: "2026-12-12",
      },
      "freecell",
    );
    expect(game).toEqual({
      key: "freecell",
      seed: 4,
      moves: partial,
      seconds: 12,
      hints: 1,
      undos: 2,
      dailyDate: "2026-12-12",
    });
  });

  it("drops games with an illegal log, a won log, the wrong variant or a bad seed", () => {
    const illegal = encodeMoves([drawMove()]);
    expect(readSavedGame({ key: "freecell", seed: 4, moves: illegal }, "freecell")).toBeNull();
    expect(
      readSavedGame({ key: "freecell", seed: 4, moves: encodeMoves(solved.moves) }, "freecell"),
    ).toBeNull();
    expect(readSavedGame({ key: "freecell", seed: 4, moves: partial }, "klondike")).toBeNull();
    expect(readSavedGame({ key: "freecell", seed: -1, moves: "" }, "freecell")).toBeNull();
    expect(readSavedGame({ key: "freecell", seed: 4, moves: "!!!" }, "freecell")).toBeNull();
    expect(readSavedGame(null, "freecell")).toBeNull();
  });

  it("survives a full save round trip", () => {
    const save = {
      ...defaultSave(),
      games: {
        ...defaultSave().games,
        freecell: readSavedGame({ key: "freecell", seed: 4, moves: partial }, "freecell"),
      },
    };
    const back = validateSave(JSON.parse(JSON.stringify(save)));
    expect(back.games.freecell?.moves).toBe(partial);
    expect(back.games.klondike).toBeNull();
  });
});
