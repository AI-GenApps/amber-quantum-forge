import { describe, expect, it } from "vitest";
import {
  applyMove,
  core,
  emptySave,
  isLevelUnlocked,
  LEVEL_COUNT,
  mergeSaves,
  newGame,
  progressOf,
  recordDaily,
  recordEndless,
  recordLevel,
  SAVE_VERSION,
  type State,
  totalStars,
  validateSave,
} from "../src/index";
import { stateOf } from "./helpers";

const won = (level: number, moves: number, stars: number, score = 100): State =>
  stateOf(["....", "....", "....", "...."], {
    mode: "level",
    level,
    status: "won",
    moves,
    stars,
    score,
  });
const over = (mode: "endless" | "daily", score: number, best = 5): State =>
  stateOf(["....", "....", "....", "...."], { mode, status: "stuck", score, best });

describe("save schema", () => {
  it("starts empty, valid and version 2", () => {
    const save = emptySave();
    expect(SAVE_VERSION).toBe(2);
    expect(save.version).toBe(SAVE_VERSION);
    expect(save.levels).toHaveLength(LEVEL_COUNT);
    expect(validateSave(save)).toEqual({ ok: true, value: save });
    expect(validateSave(JSON.parse(JSON.stringify(save)))).toEqual({ ok: true, value: save });
    expect(core.validateSave(save).ok).toBe(true);
  });

  it("migrates the version 1 stub save", () => {
    const result = validateSave({ version: 1, best: 321 });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.version).toBe(2);
      expect(result.value.endless.bestScore).toBe(321);
      expect(result.value.levels).toEqual(emptySave().levels);
    }
    const garbage = validateSave({ version: 1, best: "lots" });
    expect(garbage.ok && garbage.value.endless.bestScore).toBe(0);
  });

  it("rejects what it cannot trust without throwing", () => {
    const base = emptySave();
    const bad: unknown[] = [
      null,
      undefined,
      42,
      "x",
      [],
      {},
      { version: 0 },
      { version: 1.5 },
      { version: "2" },
      { version: 3 },
      { ...base, levels: [] },
      { ...base, levels: "no" },
      {
        ...base,
        levels: base.levels.map((l, i) => (i === 0 ? { stars: 4, bestMoves: 3, bestScore: 0 } : l)),
      },
      {
        ...base,
        levels: base.levels.map((l, i) => (i === 0 ? { stars: 1, bestMoves: 0, bestScore: 0 } : l)),
      },
      {
        ...base,
        levels: base.levels.map((l, i) => (i === 0 ? { stars: 0, bestMoves: 5, bestScore: 0 } : l)),
      },
      {
        ...base,
        levels: base.levels.map((l, i) =>
          i === 0 ? { stars: 0, bestMoves: 0, bestScore: -1 } : l,
        ),
      },
      { ...base, levels: base.levels.map((l, i) => (i === 0 ? null : l)) },
      { ...base, endless: null },
      { ...base, endless: { bestScore: 1, bestTier: 13, games: 0 } },
      { ...base, endless: { bestScore: 1.5, bestTier: 1, games: 0 } },
      { ...base, daily: null },
      { ...base, daily: { ...base.daily, lastDate: "2026-02-31" } },
      { ...base, daily: { ...base.daily, lastDate: 5 } },
      { ...base, daily: { ...base.daily, streak: -1 } },
    ];
    for (const input of bad) {
      expect(validateSave(input).ok).toBe(false);
    }
  });

  it("drops fields it does not know", () => {
    const result = validateSave({ ...emptySave(), cheat: true });
    expect(result.ok && "cheat" in result.value).toBe(false);
  });
});

describe("recording results", () => {
  it("keeps the best stars, fewest moves and best score of a level", () => {
    let save = recordLevel(emptySave(), won(3, 30, 1, 100));
    expect(save.levels[2]).toEqual({ stars: 1, bestMoves: 30, bestScore: 100 });
    save = recordLevel(save, won(3, 25, 2, 90));
    expect(save.levels[2]).toEqual({ stars: 2, bestMoves: 25, bestScore: 100 });
    save = recordLevel(save, won(3, 40, 1, 500));
    expect(save.levels[2]).toEqual({ stars: 2, bestMoves: 25, bestScore: 500 });
    expect(totalStars(save)).toBe(2);
    expect(validateSave(save).ok).toBe(true);
  });

  it("ignores lost levels and other modes", () => {
    const lost = stateOf(["....", "....", "....", "...."], {
      mode: "level",
      level: 2,
      status: "stuck",
    });
    const save = emptySave();
    expect(recordLevel(save, lost)).toBe(save);
    expect(recordLevel(save, over("endless", 5))).toBe(save);
    expect(recordEndless(save, won(1, 5, 3))).toBe(save);
    expect(recordEndless(save, stateOf(["....", "....", "....", "...."]))).toBe(save);
    expect(recordDaily(save, "2026-12-13", over("endless", 5))).toBe(save);
    expect(
      recordDaily(save, "2026-12-13", stateOf(["....", "....", "....", "...."], { mode: "daily" })),
    ).toBe(save);
    expect(recordDaily(save, "not a date", over("daily", 5))).toBe(save);
  });

  it("counts endless games and keeps the best", () => {
    let save = recordEndless(emptySave(), over("endless", 400, 6));
    save = recordEndless(save, over("endless", 250, 8));
    expect(save.endless).toEqual({ bestScore: 400, bestTier: 8, games: 2 });
  });

  it("tracks the daily streak across consecutive UTC days", () => {
    let save = recordDaily(emptySave(), "2026-12-13", over("daily", 100));
    expect(save.daily).toMatchObject({
      lastDate: "2026-12-13",
      played: 1,
      streak: 1,
      bestScore: 100,
    });
    save = recordDaily(save, "2026-12-13", over("daily", 160));
    expect(save.daily).toMatchObject({ played: 1, streak: 1, lastScore: 160, bestScore: 160 });
    save = recordDaily(save, "2026-12-14", over("daily", 50));
    expect(save.daily).toMatchObject({ played: 2, streak: 2, lastScore: 50, bestScore: 160 });
    save = recordDaily(save, "2026-12-20", over("daily", 70));
    expect(save.daily).toMatchObject({ played: 3, streak: 1 });
    expect(validateSave(save).ok).toBe(true);
  });

  it("works on real finished games", () => {
    let state = newGame(1, { mode: "level", level: 1 });
    expect(recordLevel(emptySave(), state)).toEqual(emptySave());
    while (state.status === "playing") {
      const move = [0, 1, 2, 3].find((d) => {
        try {
          applyMove(state, d);
          return true;
        } catch {
          return false;
        }
      }) as number;
      state = applyMove(state, move).state;
    }
    expect(validateSave(recordLevel(emptySave(), state)).ok).toBe(true);
  });
});

describe("progress, unlocking and merging", () => {
  it("unlocks a level once the one before is cleared", () => {
    let save = emptySave();
    expect(isLevelUnlocked(save, 1)).toBe(true);
    expect(isLevelUnlocked(save, 2)).toBe(false);
    save = recordLevel(save, won(1, 9, 3));
    expect(isLevelUnlocked(save, 2)).toBe(true);
    expect(isLevelUnlocked(save, 3)).toBe(false);
    expect(isLevelUnlocked(save, 0)).toBe(false);
    expect(isLevelUnlocked(save, 41)).toBe(false);
  });

  it("measures progress by stars first", () => {
    const a = recordLevel(emptySave(), won(1, 9, 1));
    const b = recordEndless(emptySave(), over("endless", 99999));
    expect(progressOf(a)).toBeGreaterThan(progressOf(b));
    expect(progressOf(emptySave())).toBe(0);
  });

  it("merges two saves into one that has the best of both", () => {
    let a = recordLevel(emptySave(), won(1, 12, 2, 80));
    a = recordEndless(a, over("endless", 500, 7));
    a = recordDaily(a, "2026-12-13", over("daily", 90));
    let b = recordLevel(emptySave(), won(1, 9, 3, 60));
    b = recordLevel(b, won(2, 20, 1, 70));
    b = recordDaily(b, "2026-12-14", over("daily", 40));
    const merged = mergeSaves(a, b);
    expect(merged.levels[0]).toEqual({ stars: 3, bestMoves: 9, bestScore: 80 });
    expect(merged.levels[1]?.stars).toBe(1);
    expect(merged.endless).toEqual(a.endless);
    expect(merged.daily).toMatchObject({
      lastDate: "2026-12-14",
      lastScore: 40,
      bestScore: 90,
      played: 1,
    });
    expect(mergeSaves(a, b)).toEqual(mergeSaves(b, a));
    expect(validateSave(merged).ok).toBe(true);
    expect(mergeSaves(a, a)).toEqual(a);
  });
});
