import { core, type Save, validateSave } from "@web-games/hex-hive-core";
import { describe, expect, it } from "vitest";
import { mergeHexSaves, summarizeSave } from "../src/online/merge";

const save = (patch: Partial<Save> = {}): Save => ({ ...core.emptySave(), ...patch });

/** A real game in progress after a few swipes (a resume must replay, so it is built by the core). */
const resumeOf = (mode: "classic" | "daily", moves: string, date: string | null, seed = 77) => ({
  mode,
  seed,
  date,
  moves,
});
const SHORT = core.encodeMoves([0, 1]);
const LONG = core.encodeMoves([0, 1, 2, 3, 4]);

const merged = (a: Save, b: Save): Save => {
  const result = mergeHexSaves(a, b);
  if (result.choice === "local") return a;
  if (result.choice === "server") return b;
  if (result.choice !== "merged") throw new Error("expected a decision");
  return result.save;
};

describe("mergeHexSaves", () => {
  it("keeps this device when both copies are equal", () => {
    expect(mergeHexSaves(save({ bestScore: 5 }), save({ bestScore: 5 }))).toEqual({
      choice: "local",
    });
  });

  it("keeps each record at its best and counts the most games", () => {
    const local = save({ bestScore: 900, bestTier: 5, gamesPlayed: 3 });
    const server = save({ bestScore: 400, bestTier: 8, gamesPlayed: 7 });
    const result = mergeHexSaves(local, server);
    expect(result.choice).toBe("merged");
    expect(merged(local, server)).toMatchObject({ bestScore: 900, bestTier: 8, gamesPlayed: 7 });
  });

  it("takes the cloud copy when it already holds everything, and the local one likewise", () => {
    const small = save({ bestScore: 10, gamesPlayed: 1 });
    const big = save({ bestScore: 99, bestTier: 4, gamesPlayed: 5 });
    expect(mergeHexSaves(small, big)).toEqual({ choice: "server" });
    expect(mergeHexSaves(big, small)).toEqual({ choice: "local" });
  });

  it("keeps the later daily result and the streak that ends later", () => {
    const local = save({
      daily: { date: "2026-12-12", score: 300 },
      streak: { count: 2, lastDate: "2026-12-12" },
      gamesPlayed: 2,
    });
    const server = save({
      daily: { date: "2026-12-13", score: 120 },
      streak: { count: 3, lastDate: "2026-12-13" },
      gamesPlayed: 3,
    });
    expect(merged(local, server)).toMatchObject({
      daily: { date: "2026-12-13", score: 120 },
      streak: { count: 3, lastDate: "2026-12-13" },
    });
  });

  it("keeps the better score of one day's daily result", () => {
    const a = save({
      daily: { date: "2026-12-13", score: 500 },
      streak: { count: 1, lastDate: "2026-12-13" },
    });
    const b = save({
      daily: { date: "2026-12-13", score: 800 },
      streak: { count: 1, lastDate: "2026-12-13" },
    });
    expect(merged(a, b).daily).toEqual({ date: "2026-12-13", score: 800 });
  });

  it("keeps the longer game in progress when the copies are equally far along", () => {
    const local = save({ gamesPlayed: 2, resume: resumeOf("classic", SHORT, null) });
    const server = save({ gamesPlayed: 2, resume: resumeOf("classic", LONG, null, 78) });
    expect(merged(local, server).resume?.moves).toBe(LONG);
    expect(merged(server, local).resume?.moves).toBe(LONG);
  });

  it("keeps a lone game in progress from either side", () => {
    const withGame = save({ gamesPlayed: 2, resume: resumeOf("classic", SHORT, null) });
    const without = save({ gamesPlayed: 2, bestScore: 40 });
    expect(merged(withGame, without).resume?.moves).toBe(SHORT);
    expect(merged(without, withGame).resume?.moves).toBe(SHORT);
    expect(merged(without, withGame).bestScore).toBe(40);
  });

  it("does not bring back a game the other copy already finished", () => {
    const stale = save({ gamesPlayed: 2, resume: resumeOf("classic", LONG, null) });
    const later = save({ gamesPlayed: 3, bestScore: 80 });
    expect(merged(stale, later).resume).toBeNull();
    expect(merged(later, stale).resume).toBeNull();
  });

  it("drops a daily game in progress when that day's result is already in", () => {
    const date = "2026-12-13";
    const playing = save({
      gamesPlayed: 1,
      resume: resumeOf("daily", SHORT, date, core.dailySeed(date)),
    });
    const done = save({
      gamesPlayed: 1,
      daily: { date, score: 50 },
      streak: { count: 1, lastDate: date },
    });
    expect(merged(playing, done).resume).toBeNull();
  });

  it("always produces a save the core accepts, and is the same in both directions", () => {
    const local = save({
      bestScore: 10,
      gamesPlayed: 4,
      daily: { date: "2026-12-12", score: 5 },
      streak: { count: 1, lastDate: "2026-12-12" },
      resume: resumeOf("classic", SHORT, null),
    });
    const server = save({
      bestTier: 6,
      gamesPlayed: 4,
      resume: resumeOf("classic", LONG, null, 5),
    });
    const one = merged(local, server);
    expect(validateSave(one).ok).toBe(true);
    expect(merged(server, local)).toEqual(one);
    expect(mergeHexSaves(one, server).choice).not.toBe("ask");
  });

  it("summarizes a save in one line", () => {
    expect(summarizeSave(save({ gamesPlayed: 12, bestScore: 3400 }))).toBe("12 games, best 3400");
  });
});
