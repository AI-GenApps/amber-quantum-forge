import { describe, expect, it } from "vitest";
import {
  BOOK_MASK,
  bookTiers,
  core,
  emptySave,
  mergeSaves,
  newDiscoveries,
  newGame,
  recordGame,
  SAVE_MIGRATIONS,
  SAVE_VERSION,
  validateSave,
} from "../src/index";
import { play, stateOf } from "./helpers";

describe("save schema", () => {
  it("is versioned and an empty save validates", () => {
    expect(SAVE_VERSION).toBe(2);
    expect(core.saveVersion).toBe(SAVE_VERSION);
    expect(emptySave()).toEqual({
      version: 2,
      best: 0,
      bestTier: 0,
      games: 0,
      book: 0,
      catalysts: 0,
    });
    expect(validateSave(emptySave())).toEqual({ ok: true, value: emptySave() });
  });

  it("round-trips through JSON and drops unknown fields", () => {
    const save = {
      ...emptySave(),
      best: 1234,
      bestTier: 7,
      games: 9,
      book: 0b1011_1111,
      catalysts: 4,
    };
    expect(validateSave(JSON.parse(JSON.stringify(save)))).toEqual({ ok: true, value: save });
    const noisy = validateSave({ ...save, hacked: true, __proto__: { x: 1 } });
    expect(noisy).toEqual({ ok: true, value: save });
  });

  it("migrates the version 1 save of the B1 stub", () => {
    expect(validateSave({ version: 1, best: 77 })).toEqual({
      ok: true,
      value: { version: 2, best: 77, bestTier: 0, games: 0, book: 0, catalysts: 0 },
    });
    expect(Object.keys(SAVE_MIGRATIONS)).toEqual(["1"]);
    expect(validateSave({ version: 1, best: -1 }).ok).toBe(false);
  });

  it("rejects bad data without throwing", () => {
    const good = emptySave();
    const bad: unknown[] = [
      null,
      undefined,
      42,
      "save",
      [],
      {},
      { ...good, version: 0 },
      { ...good, version: 1.5 },
      { ...good, version: "2" },
      { ...good, version: 3 },
      { ...good, best: -1 },
      { ...good, best: 1.5 },
      { ...good, best: "9" },
      { ...good, best: Number.NaN },
      { ...good, bestTier: 12 },
      { ...good, bestTier: -1 },
      { ...good, games: -1 },
      { ...good, book: BOOK_MASK + 1 },
      { ...good, book: -1 },
      { ...good, catalysts: 0.5 },
      { version: 2 },
    ];
    for (const input of bad) {
      const result = validateSave(input);
      expect([JSON.stringify(input), result.ok]).toEqual([JSON.stringify(input), false]);
      if (!result.ok) expect(result.error.length).toBeGreaterThan(0);
    }
  });

  it("reports a missing migration step", () => {
    const saved = SAVE_MIGRATIONS[1];
    delete (SAVE_MIGRATIONS as Record<number, unknown>)[1];
    try {
      expect(validateSave({ version: 1, best: 1 })).toEqual({
        ok: false,
        error: "unsupported save version",
      });
    } finally {
      (SAVE_MIGRATIONS as Record<number, unknown>)[1] = saved;
    }
  });
});

describe("collection book", () => {
  it("lists the tiers of a mask in ascending order", () => {
    expect(bookTiers(0)).toEqual([]);
    expect(bookTiers(0b101)).toEqual([0, 2]);
    expect(bookTiers(BOOK_MASK)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });

  it("records a game: best, top tier, count, book and catalysts", () => {
    const state = stateOf(
      [
        [3, 1, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
      ],
      {
        score: 500,
        discovered: 0b111,
        catalysts: 2,
      },
    );
    const save = recordGame(emptySave(), state);
    expect(save).toEqual({
      version: 2,
      best: 500,
      bestTier: 2,
      games: 1,
      book: 0b111,
      catalysts: 2,
    });
    const worse = recordGame(save, { ...state, score: 10, top: 0, discovered: 0b1, catalysts: 0 });
    expect(worse).toEqual({ ...save, games: 2 });
    expect(validateSave(worse).ok).toBe(true);
  });

  it("tells which discoveries of a game are new to the book", () => {
    const state = stateOf(
      [
        [3, 1, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
      ],
      { discovered: 0b1101 },
    );
    expect(newDiscoveries(emptySave(), state)).toEqual([0, 2, 3]);
    expect(newDiscoveries({ ...emptySave(), book: 0b101 }, state)).toEqual([3]);
    expect(newDiscoveries({ ...emptySave(), book: BOOK_MASK }, state)).toEqual([]);
  });

  it("fills the book from real games", () => {
    let save = emptySave();
    for (let seed = 1; seed <= 10; seed += 1) save = recordGame(save, play(seed).final);
    expect(save.games).toBe(10);
    expect(bookTiers(save.book).length).toBeGreaterThanOrEqual(5);
    expect(save.bestTier).toBeGreaterThanOrEqual(5);
    expect(validateSave(save).ok).toBe(true);
    expect(newDiscoveries(save, newGame(1))).toEqual([]);
  });

  it("merges two profiles without losing anything", () => {
    const a = { ...emptySave(), best: 10, bestTier: 3, games: 5, book: 0b0011, catalysts: 1 };
    const b = { ...emptySave(), best: 99, bestTier: 2, games: 2, book: 0b0110, catalysts: 7 };
    expect(mergeSaves(a, b)).toEqual({
      version: 2,
      best: 99,
      bestTier: 3,
      games: 5,
      book: 0b0111,
      catalysts: 7,
    });
    expect(mergeSaves(a, b)).toEqual(mergeSaves(b, a));
    expect(mergeSaves(a, a)).toEqual(a);
  });
});
