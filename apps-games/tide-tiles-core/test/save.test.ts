import { describe, expect, it } from "vitest";
import {
  core,
  emptySave,
  encodeMoves,
  MAX_DAILY_ENTRIES,
  MIGRATIONS,
  resumeRun,
  SAVE_VERSION,
  validateSave,
} from "../src/index";
import { play, scrambled } from "./helpers";

const full = {
  version: SAVE_VERSION,
  bestScore: 1234,
  bestTier: 7,
  gamesPlayed: 5,
  totalSwipes: 800,
  daily: { "2026-12-12": 400, "2026-12-13": 500 },
  run: null,
};

describe("save schema", () => {
  it("has a valid empty save at the current version", () => {
    expect(SAVE_VERSION).toBe(2);
    expect(core.saveVersion).toBe(SAVE_VERSION);
    expect(validateSave(emptySave())).toEqual({ ok: true, value: emptySave() });
  });

  it("round-trips a full save through JSON", () => {
    expect(validateSave(JSON.parse(JSON.stringify(full)))).toEqual({ ok: true, value: full });
  });

  it("migrates the version 1 save of the first scaffold", () => {
    expect(MIGRATIONS[1]).toBeTypeOf("function");
    expect(validateSave({ version: 1, best: 90 })).toEqual({
      ok: true,
      value: { ...emptySave(), bestScore: 90 },
    });
    expect(validateSave({ version: 1, best: "lots" }).ok).toBe(false);
    expect(validateSave({ version: 1 }).ok).toBe(false);
  });

  it("rejects what is not a save, without throwing", () => {
    const bad = [
      null,
      undefined,
      42,
      "x",
      [],
      {},
      { ...full, version: 0 },
      { ...full, version: 1.5 },
      { ...full, version: "2" },
      { ...full, version: SAVE_VERSION + 1 },
      { ...full, bestScore: -1 },
      { ...full, bestScore: 1.5 },
      { ...full, bestScore: Number.NaN },
      { ...full, bestScore: 1e13 },
      { ...full, bestTier: 16 },
      { ...full, gamesPlayed: "5" },
      { ...full, totalSwipes: -3 },
      { ...full, daily: [] },
      { ...full, daily: null },
      { ...full, daily: { yesterday: 3 } },
      { ...full, daily: { "2026-12-13": -1 } },
      { ...full, run: 5 },
      { ...full, run: [] },
      { ...full, run: { seed: -1, moves: "" } },
      { ...full, run: { seed: 1, moves: 7 } },
      { ...full, run: { seed: 1, moves: "!!" } },
      { ...full, run: { seed: 1, moves: "A".repeat(20_001) } },
    ];
    for (const input of bad) {
      expect(validateSave(input).ok, JSON.stringify(input)).toBe(false);
    }
  });

  it("keeps only the 60 most recent daily scores", () => {
    const daily: Record<string, number> = {};
    for (let i = 0; i < 90; i += 1) {
      daily[new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10)] = i;
    }
    const result = validateSave({ ...full, daily });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const dates = Object.keys(result.value.daily).sort();
    expect(dates).toHaveLength(MAX_DAILY_ENTRIES);
    expect(dates.at(-1)).toBe("2026-03-31");
    expect(result.value.daily["2026-03-31"]).toBe(89);
  });

  it("drops unknown fields", () => {
    const result = validateSave({ ...full, cheat: true });
    expect(result).toEqual({ ok: true, value: full });
  });
});

describe("a saved run", () => {
  const seed = 123;
  const partial = play(seed, scrambled(1), 30).moves;
  const run = { seed, moves: encodeMoves(partial) };

  it("resumes by replaying it", () => {
    const state = resumeRun(run);
    expect(state).not.toBeNull();
    expect(state?.swipes).toBe(30);
    expect(validateSave({ ...full, run })).toEqual({ ok: true, value: { ...full, run } });
  });

  it("is dropped, not rejected, when it no longer replays", () => {
    const broken = { seed, moves: `${run.moves}${run.moves}${run.moves}${run.moves}` };
    expect(resumeRun({ seed, moves: "E" })).toBeNull();
    for (const moves of ["E", "g", encodeMoves([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])]) {
      expect(resumeRun({ seed, moves })).toBeNull();
    }
    expect(validateSave({ ...full, run: broken })).toEqual({
      ok: true,
      value: { ...full, run: null },
    });
  });

  it("is dropped when the game already ended", () => {
    const done = play(seed, scrambled(1), 20_000);
    const finished = { seed, moves: encodeMoves(done.moves) };
    expect(resumeRun(finished)).toBeNull();
    expect(validateSave({ ...full, run: finished })).toEqual({
      ok: true,
      value: { ...full, run: null },
    });
  });

  it("is dropped when it plays past the end of the game", () => {
    const done = play(seed, scrambled(1), 20_000);
    const past = { seed, moves: encodeMoves([...done.moves, 0]) };
    expect(resumeRun(past)).toBeNull();
  });
});
