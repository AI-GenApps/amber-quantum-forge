import { describe, expect, it } from "vitest";
import {
  core,
  emptySave,
  encodeMoves,
  MAX_TIER,
  migrateSave,
  SAVE_MIGRATIONS,
  SAVE_VERSION,
  validateSave,
} from "../src/index";
import { firstColumn, greedyPolicy, play } from "./helpers/play";

const good = {
  version: SAVE_VERSION,
  bestScore: 1200,
  highestTier: 7,
  longestChain: 4,
  gamesPlayed: 9,
  daily: { date: "2026-12-13", score: 640, best: 6 },
  current: null,
};

describe("save schema", () => {
  it("has a fresh save that validates", () => {
    const fresh = emptySave();
    expect(fresh.version).toBe(SAVE_VERSION);
    expect(core.saveVersion).toBe(SAVE_VERSION);
    expect(validateSave(fresh)).toEqual({ ok: true, value: fresh });
    expect(fresh).toEqual({
      version: 2,
      bestScore: 0,
      highestTier: 0,
      longestChain: 0,
      gamesPlayed: 0,
      daily: null,
      current: null,
    });
  });

  it("round-trips a full save through JSON", () => {
    const result = validateSave(JSON.parse(JSON.stringify(good)));
    expect(result).toEqual({ ok: true, value: good });
  });

  it("drops unknown fields", () => {
    const result = validateSave({ ...good, cheat: true, daily: { ...good.daily, extra: 1 } });
    expect(result).toEqual({ ok: true, value: good });
  });

  it("keeps a game in progress that replays and is not over", () => {
    const { moves } = play(31, greedyPolicy, 25);
    const current = { seed: 31, moves: encodeMoves(moves) };
    expect(validateSave({ ...good, current })).toEqual({ ok: true, value: { ...good, current } });
  });

  it("forgets a game in progress that is already over", () => {
    const { moves } = play(5, firstColumn, 3000);
    const current = { seed: 5, moves: encodeMoves(moves) };
    expect(validateSave({ ...good, current })).toEqual({ ok: true, value: good });
  });
});

describe("save rejection", () => {
  it.each([null, undefined, 42, "x", [], true])("rejects %j", (input) => {
    const result = validateSave(input);
    expect(result.ok).toBe(false);
  });

  it.each([
    ["bestScore", -1],
    ["bestScore", 1.5],
    ["bestScore", "10"],
    ["bestScore", Number.NaN],
    ["bestScore", 2_000_000_000],
    ["highestTier", MAX_TIER + 1],
    ["longestChain", 1000],
    ["gamesPlayed", -3],
    ["daily", "today"],
    ["daily", { date: "2026-02-30", score: 1, best: 1 }],
    ["daily", { date: "2026-12-13", score: -1, best: 1 }],
    ["daily", { date: "2026-12-13", score: 1, best: 99 }],
    ["current", 7],
    ["current", { seed: -1, moves: "A" }],
    ["current", { seed: 1.5, moves: "A" }],
    ["current", { seed: 1, moves: 5 }],
    ["current", { seed: 1, moves: "!!!" }],
    ["current", { seed: 1, moves: "AF" }],
  ])("rejects a bad %s (%j)", (field, value) => {
    const result = validateSave({ ...good, [field]: value });
    expect(result.ok).toBe(false);
  });

  it("rejects a game in progress that is not a legal game", () => {
    // A column that does not exist cannot decode; a move after the end cannot replay.
    const finished = play(5, firstColumn, 3000).moves;
    const tampered = { seed: 5, moves: `${encodeMoves(finished)}A` };
    expect(validateSave({ ...good, current: tampered }).ok).toBe(false);
  });

  it.each([
    [{ ...good, version: 0 }],
    [{ ...good, version: -1 }],
    [{ ...good, version: 1.5 }],
    [{ ...good, version: "2" }],
    [{ ...good, version: SAVE_VERSION + 1 }],
    [{ bestScore: 1 }],
  ])("rejects an unusable version %j", (input) => {
    const result = validateSave(input);
    expect(result.ok).toBe(false);
  });

  it("never throws, whatever it is given", () => {
    const hostile: unknown[] = [
      Object.create(null),
      { version: 2 },
      { version: 1 },
      { version: 1, best: "x" },
      JSON.parse('{"version":2,"__proto__":{"x":1}}'),
    ];
    for (const input of hostile) expect(() => validateSave(input)).not.toThrow();
  });
});

describe("save migration", () => {
  it("lifts a version 1 save (the B1 scaffold) to the current shape", () => {
    expect(validateSave({ version: 1, best: 340 })).toEqual({
      ok: true,
      value: { ...emptySave(), bestScore: 340 },
    });
    expect(Object.keys(SAVE_MIGRATIONS)).toEqual(["1"]);
  });

  it("validates after migrating: a bad version 1 save is still rejected", () => {
    expect(validateSave({ version: 1, best: -5 }).ok).toBe(false);
    expect(validateSave({ version: 1 }).ok).toBe(false);
  });

  it("migrateSave steps up one version at a time and leaves a current save as is", () => {
    const migrated = migrateSave({ version: 1, best: 9 });
    expect(migrated.ok && migrated.value.version).toBe(2);
    const same = migrateSave(good);
    expect(same.ok && same.value).toEqual(good);
    expect(migrateSave(null).ok).toBe(false);
  });
});
