import { emptySave, encodeMoves, type Save, validateSave } from "@web-games/drop-fuse-core";
import { describe, expect, it } from "vitest";
import { mergeSaves } from "../src/online/merge";
import { columns } from "./helpers/play";

const save = (patch: Partial<Save> = {}): Save => ({ ...emptySave(), ...patch });
const playing = (seed: number, drops: number) => ({
  seed,
  moves: encodeMoves(columns(seed, drops)),
});

const mergedOf = (local: Save, server: Save): Save => {
  const result = mergeSaves(local, server);
  if (result.choice === "local") return local;
  if (result.choice === "server") return server;
  if (result.choice === "merged") return result.save;
  throw new Error("the merge never asks");
};

describe("mergeSaves", () => {
  it("keeps this device when both copies are the same", () => {
    const a = save({ bestScore: 500, gamesPlayed: 3 });
    expect(mergeSaves(a, { ...a })).toEqual({ choice: "local" });
    expect(mergeSaves(emptySave(), emptySave())).toEqual({ choice: "local" });
  });

  it("takes the whole copy that is ahead in everything", () => {
    const behind = save({ bestScore: 100, highestTier: 3, longestChain: 1, gamesPlayed: 2 });
    const ahead = save({ bestScore: 900, highestTier: 6, longestChain: 4, gamesPlayed: 9 });
    expect(mergeSaves(behind, ahead)).toEqual({ choice: "server" });
    expect(mergeSaves(ahead, behind)).toEqual({ choice: "local" });
  });

  it("keeps the best of both when each device is ahead somewhere", () => {
    const local = save({ bestScore: 900, highestTier: 4, longestChain: 2, gamesPlayed: 5 });
    const server = save({ bestScore: 300, highestTier: 7, longestChain: 6, gamesPlayed: 8 });
    const result = mergeSaves(local, server);
    expect(result.choice).toBe("merged");
    expect(mergedOf(local, server)).toEqual({
      ...emptySave(),
      bestScore: 900,
      highestTier: 7,
      longestChain: 6,
      gamesPlayed: 8,
    });
  });

  it("is symmetric for the numbers", () => {
    const a = save({ bestScore: 10, highestTier: 9, longestChain: 1, gamesPlayed: 4 });
    const b = save({ bestScore: 20, highestTier: 2, longestChain: 5, gamesPlayed: 1 });
    const { current: _a, daily: _ad, ...left } = mergedOf(a, b);
    const { current: _b, daily: _bd, ...right } = mergedOf(b, a);
    expect(left).toEqual(right);
  });

  it("keeps the later daily, and the higher score of the same board", () => {
    const old = { date: "2026-12-11", score: 900, best: 6 };
    const recent = { date: "2026-12-12", score: 100, best: 3 };
    expect(mergedOf(save({ daily: old }), save({ daily: recent })).daily).toEqual(recent);
    expect(mergedOf(save({ daily: recent }), save({ daily: old })).daily).toEqual(recent);
    expect(mergedOf(save({ daily: null }), save({ daily: old })).daily).toEqual(old);
    expect(mergedOf(save({ daily: old }), save({ daily: null })).daily).toEqual(old);
    const better = { date: "2026-12-12", score: 400, best: 4 };
    expect(mergedOf(save({ daily: recent }), save({ daily: better })).daily).toEqual(better);
    expect(mergedOf(save({ daily: better }), save({ daily: recent })).daily).toEqual(better);
  });

  describe("the game in progress", () => {
    it("uses the one cloud game on a fresh device", () => {
      const cloud = save({ gamesPlayed: 2, current: playing(11, 6) });
      expect(mergedOf(emptySave(), cloud).current).toEqual(cloud.current);
    });

    it("does not bring back a game this device already finished", () => {
      const stale = save({ gamesPlayed: 2, current: playing(11, 6) });
      const finishedHere = save({ gamesPlayed: 3, current: null });
      expect(mergedOf(finishedHere, stale).current).toBeNull();
      expect(mergedOf(stale, finishedHere).current).toBeNull();
    });

    it("takes the game of the device that finished more games", () => {
      const here = save({ gamesPlayed: 4, current: playing(21, 3) });
      const there = save({ gamesPlayed: 6, current: playing(22, 3) });
      expect(mergedOf(here, there).current).toEqual(there.current);
      expect(mergedOf(there, here).current).toEqual(there.current);
    });

    it("at equal counts, the same game with more drops wins", () => {
      const short = save({ gamesPlayed: 2, current: playing(31, 3) });
      const long = save({ gamesPlayed: 2, current: playing(31, 9) });
      expect(mergedOf(short, long).current).toEqual(long.current);
      expect(mergedOf(long, short).current).toEqual(long.current);
    });

    it("at equal counts, a game beats none and different games keep this device's", () => {
      const a = save({ gamesPlayed: 2, current: playing(41, 3) });
      const b = save({ gamesPlayed: 2, current: playing(42, 5) });
      expect(mergedOf(a, save({ gamesPlayed: 2 })).current).toEqual(a.current);
      expect(mergedOf(save({ gamesPlayed: 2 }), a).current).toEqual(a.current);
      expect(mergedOf(a, b).current).toEqual(a.current);
      expect(mergedOf(b, a).current).toEqual(b.current);
    });
  });

  it("always produces a save the core accepts", () => {
    const local = save({
      bestScore: 700,
      gamesPlayed: 3,
      daily: { date: "2026-12-12", score: 50, best: 2 },
      current: playing(51, 8),
    });
    const server = save({
      highestTier: 8,
      longestChain: 5,
      gamesPlayed: 7,
      current: playing(52, 4),
    });
    const merged = mergedOf(local, server);
    const checked = validateSave(JSON.parse(JSON.stringify(merged)));
    expect(checked.ok).toBe(true);
    expect(checked.ok && checked.value).toEqual(merged);
  });
});
