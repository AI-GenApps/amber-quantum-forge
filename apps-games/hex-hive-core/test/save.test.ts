import { describe, expect, it } from "vitest";
import {
  core,
  emptySave,
  encodeMoves,
  legalMoves,
  mergeSaves,
  newGame,
  recordFinishedGame,
  SAVE_VERSION,
  type Save,
  type State,
  validateSave,
} from "../src/index";
import { playRandom } from "./helpers";

const ok = (input: unknown): Save => {
  const result = validateSave(input);
  if (!result.ok) throw new Error(result.error);
  return result.value;
};
const bad = (input: unknown): string => {
  const result = validateSave(input);
  if (result.ok) throw new Error("expected a rejection");
  return result.error;
};

describe("save schema", () => {
  it("has an empty save that validates and round-trips through JSON", () => {
    const save = emptySave();
    expect(save.version).toBe(SAVE_VERSION);
    expect(ok(save)).toEqual(save);
    expect(ok(JSON.parse(JSON.stringify(save)))).toEqual(save);
    expect(core.emptySave()).toEqual(save);
    expect(SAVE_VERSION).toBe(2);
  });

  it("rejects things that are not saves, without throwing", () => {
    for (const input of [null, undefined, 42, "x", [], true, () => 1]) {
      expect(validateSave(input).ok).toBe(false);
    }
    expect(bad({})).toMatch(/version/);
    expect(bad({ version: 0 })).toMatch(/version/);
    expect(bad({ version: "2" })).toMatch(/version/);
    expect(bad({ version: 1.5 })).toMatch(/version/);
  });

  it("rejects a save from a newer version", () => {
    expect(bad({ ...emptySave(), version: SAVE_VERSION + 1 })).toMatch(/newer/);
  });

  it("drops fields it does not know", () => {
    expect(ok({ ...emptySave(), extra: "x" })).toEqual(emptySave());
  });

  it("checks every number", () => {
    for (const patch of [
      { bestScore: -1 },
      { bestScore: 1.5 },
      { bestScore: "9" },
      { bestScore: Number.POSITIVE_INFINITY },
      { bestTier: 15 },
      { bestTier: -1 },
      { gamesPlayed: -3 },
      { gamesPlayed: null },
    ]) {
      expect(validateSave({ ...emptySave(), ...patch }).ok).toBe(false);
    }
    expect(ok({ ...emptySave(), bestScore: 123_456, bestTier: 14, gamesPlayed: 9 })).toMatchObject({
      bestScore: 123_456,
      bestTier: 14,
    });
  });

  it("checks the daily result and the streak", () => {
    const base = emptySave();
    expect(ok({ ...base, daily: { date: "2026-12-13", score: 40 } }).daily).toEqual({
      date: "2026-12-13",
      score: 40,
    });
    for (const daily of [
      {},
      { date: "2026-02-30", score: 1 },
      { date: "2026-12-13", score: -1 },
      { date: "2026-12-13" },
      "x",
    ]) {
      expect(validateSave({ ...base, daily }).ok).toBe(false);
    }
    expect(ok({ ...base, streak: { count: 3, lastDate: "2026-12-13" } }).streak.count).toBe(3);
    for (const streak of [
      null,
      { count: 3, lastDate: null },
      { count: 0, lastDate: "2026-12-13" },
      { count: 1, lastDate: "13/12" },
      { count: -1, lastDate: null },
    ]) {
      expect(validateSave({ ...base, streak }).ok).toBe(false);
    }
  });

  it("checks that a resumable game really is a game in progress", () => {
    const game = playRandom(newGame(40), 40);
    const part = encodeMoves(game.moves.slice(0, 12));
    const at = game.states.findIndex((s) => legalMoves(s).length > 0 && legalMoves(s).length < 6);
    const state = game.states[at] as State;
    const illegal = [0, 1, 2, 3, 4, 5].find((d) => !legalMoves(state).includes(d as 0)) as 0;
    const resume = { mode: "classic", seed: 40, date: null, moves: part };
    expect(ok({ ...emptySave(), resume }).resume).toEqual(resume);
    const daily = { mode: "daily", seed: 40, date: "2026-12-13", moves: part };
    expect(ok({ ...emptySave(), resume: daily }).resume).toEqual(daily);
    for (const broken of [
      "x",
      { ...resume, mode: "blitz" },
      { ...resume, seed: -1 },
      { ...resume, seed: 2 ** 32 },
      { ...resume, date: "2026-12-13" },
      { ...daily, date: null },
      { ...daily, date: "nope" },
      { ...resume, moves: 5 },
      { ...resume, moves: "!!" },
      { ...resume, moves: "A".repeat(20_001) },
      { ...resume, moves: encodeMoves(game.moves) }, // finished: nothing to resume
      { ...resume, moves: encodeMoves([...game.moves.slice(0, at), illegal]) },
    ]) {
      expect(validateSave({ ...emptySave(), resume: broken }).ok).toBe(false);
    }
  });
});

describe("migration", () => {
  it("upgrades a version 1 save (just a best score) to the current shape", () => {
    expect(ok({ version: 1, best: 777 })).toEqual({ ...emptySave(), bestScore: 777 });
    expect(core.validateSave({ version: 1, best: 0 })).toEqual({ ok: true, value: emptySave() });
  });

  it("rejects a damaged version 1 save", () => {
    for (const input of [{ version: 1 }, { version: 1, best: -5 }, { version: 1, best: "9" }]) {
      expect(validateSave(input).ok).toBe(false);
    }
  });
});

describe("recording games", () => {
  it("keeps the best score and tier and counts games, clearing a resumable game", () => {
    const save: Save = {
      ...emptySave(),
      resume: { mode: "classic", seed: 1, date: null, moves: "" },
    };
    const a = recordFinishedGame(save, { mode: "classic", score: 500, best: 5 });
    expect(a).toMatchObject({
      bestScore: 500,
      bestTier: 5,
      gamesPlayed: 1,
      resume: null,
      daily: null,
    });
    const b = recordFinishedGame(a, { mode: "classic", score: 100, best: 3 });
    expect(b).toMatchObject({ bestScore: 500, bestTier: 5, gamesPlayed: 2 });
    expect(a.gamesPlayed).toBe(1);
  });

  it("records the daily result and grows the streak across consecutive days only", () => {
    let save = emptySave();
    save = recordFinishedGame(save, { mode: "daily", score: 60, best: 4, date: "2026-12-12" });
    expect(save.daily).toEqual({ date: "2026-12-12", score: 60 });
    expect(save.streak).toEqual({ count: 1, lastDate: "2026-12-12" });
    save = recordFinishedGame(save, { mode: "daily", score: 90, best: 4, date: "2026-12-13" });
    expect(save.streak).toEqual({ count: 2, lastDate: "2026-12-13" });
    save = recordFinishedGame(save, { mode: "daily", score: 40, best: 3, date: "2026-12-13" });
    expect(save.daily).toEqual({ date: "2026-12-13", score: 90 });
    expect(save.streak.count).toBe(2);
    save = recordFinishedGame(save, { mode: "daily", score: 120, best: 5, date: "2026-12-13" });
    expect(save.daily?.score).toBe(120);
    save = recordFinishedGame(save, { mode: "daily", score: 10, best: 2, date: "2026-12-20" });
    expect(save.streak).toEqual({ count: 1, lastDate: "2026-12-20" });
    expect(validateSave(save).ok).toBe(true);
    // A daily without a date is just a game.
    expect(recordFinishedGame(emptySave(), { mode: "daily", score: 5, best: 1 }).daily).toBeNull();
    // The streak counts across a month and year change.
    const jan = recordFinishedGame(
      recordFinishedGame(emptySave(), { mode: "daily", score: 1, best: 1, date: "2026-12-31" }),
      { mode: "daily", score: 1, best: 1, date: "2027-01-01" },
    );
    expect(jan.streak.count).toBe(2);
  });
});

describe("merging saves of one player", () => {
  const day = (date: string, score: number) => ({ date, score });

  it("keeps every record at its best", () => {
    const a: Save = { ...emptySave(), bestScore: 10, bestTier: 5, gamesPlayed: 3 };
    const b: Save = { ...emptySave(), bestScore: 99, bestTier: 4, gamesPlayed: 7 };
    expect(mergeSaves(a, b)).toMatchObject({ bestScore: 99, bestTier: 5, gamesPlayed: 7 });
    expect(mergeSaves(a, b)).toEqual(mergeSaves(b, a));
    expect(validateSave(mergeSaves(a, b)).ok).toBe(true);
  });

  it("takes the later daily result, or the higher one of the same day", () => {
    const base = emptySave();
    const a: Save = { ...base, daily: day("2026-12-12", 500) };
    const b: Save = { ...base, daily: day("2026-12-13", 40) };
    expect(mergeSaves(a, b).daily).toEqual(day("2026-12-13", 40));
    expect(mergeSaves(b, a).daily).toEqual(day("2026-12-13", 40));
    expect(mergeSaves(a, { ...base, daily: day("2026-12-12", 600) }).daily).toEqual(
      day("2026-12-12", 600),
    );
    expect(mergeSaves(a, base).daily).toEqual(a.daily);
    expect(mergeSaves(base, a).daily).toEqual(a.daily);
    expect(mergeSaves(base, base).daily).toBeNull();
  });

  it("takes the streak that ends later, or the longer one that ends the same day", () => {
    const base = emptySave();
    const a: Save = { ...base, streak: { count: 5, lastDate: "2026-12-12" } };
    const b: Save = { ...base, streak: { count: 2, lastDate: "2026-12-13" } };
    expect(mergeSaves(a, b).streak).toEqual(b.streak);
    expect(mergeSaves(b, a).streak).toEqual(b.streak);
    const c: Save = { ...base, streak: { count: 4, lastDate: "2026-12-13" } };
    expect(mergeSaves(b, c).streak).toEqual(c.streak);
    expect(mergeSaves(c, b).streak).toEqual(c.streak);
    expect(mergeSaves(base, base).streak).toEqual(base.streak);
  });

  it("keeps the longer unfinished game", () => {
    const base = emptySave();
    const game = playRandom(newGame(3), 3).moves;
    const short = {
      mode: "classic",
      seed: 3,
      date: null,
      moves: encodeMoves(game.slice(0, 4)),
    } as const;
    const long = { ...short, moves: encodeMoves(game.slice(0, 9)) };
    expect(mergeSaves({ ...base, resume: short }, { ...base, resume: long }).resume).toEqual(long);
    expect(mergeSaves({ ...base, resume: long }, { ...base, resume: short }).resume).toEqual(long);
    expect(mergeSaves({ ...base, resume: short }, base).resume).toEqual(short);
    expect(mergeSaves(base, { ...base, resume: short }).resume).toEqual(short);
    expect(mergeSaves(base, base).resume).toBeNull();
  });
});
