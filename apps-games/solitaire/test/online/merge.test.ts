import {
  defaultSave,
  klondikeOptions,
  optionsKey,
  type SolitaireSave,
} from "@web-games/solitaire-core";
import { describe, expect, it } from "vitest";
import {
  basePrints,
  gamePrint,
  hasProgress,
  mergeSaves,
  saveHash,
} from "../../src/online/sync/merge";
import { gameInProgress, savedProgress, withGame, withStars } from "./fixtures";

const KEY = optionsKey(klondikeOptions(1));

describe("merging progress", () => {
  it("takes the larger counters and the better bests, never losing a win", () => {
    const a = savedProgress(5, 3);
    const b = savedProgress(8, 2);
    const { save, conflicts } = mergeSaves(a, b, { prefer: "local" });
    expect(conflicts).toEqual([]);
    const row = save.stats[KEY];
    expect(row?.played).toBe(8);
    expect(row?.won).toBe(3);
    expect(row?.bestSeconds).toBe(100);
    expect(row?.fewestMoves).toBe(90);
  });

  it("unions the stars with the best value per deal", () => {
    const a = withStars(defaultSave(), 11);
    const b = withStars(withStars(defaultSave(), 22), 11);
    const { save } = mergeSaves(a, b, { prefer: "local" });
    expect(Object.keys(save.stars).sort()).toEqual([`${KEY}:11`, `${KEY}:22`]);
  });

  it("unions daily results and keeps the better of a shared day", () => {
    const base = defaultSave();
    const day = "2026-12-12|klondike";
    const a: SolitaireSave = {
      ...base,
      daily: {
        streak: base.daily.streak,
        results: { [day]: { stars: 2, seconds: 300, moves: 120, kind: "daily" } },
      },
    };
    const b: SolitaireSave = {
      ...base,
      daily: {
        streak: base.daily.streak,
        results: {
          [day]: { stars: 3, seconds: 400, moves: 100, kind: "archive" },
          "2026-12-11|spider": { stars: 1, seconds: 500, moves: 200, kind: "archive" },
        },
      },
    };
    const { save } = mergeSaves(a, b, { prefer: "server" });
    expect(save.daily.results[day]).toEqual({ stars: 3, seconds: 300, moves: 100, kind: "daily" });
    expect(Object.keys(save.daily.results)).toHaveLength(2);
  });

  it("keeps the more recent streak and the longest of both, with every medallion", () => {
    const base = defaultSave();
    const streak = (current: number, longest: number, lastDay: string, medallions: number[]) => ({
      ...base,
      daily: {
        ...base.daily,
        streak: { ...base.daily.streak, current, longest, lastDay, medallions },
      },
    });
    const { save } = mergeSaves(
      streak(2, 9, "2026-12-13", [3, 7]),
      streak(12, 12, "2026-12-10", [3, 7]),
      {
        prefer: "local",
      },
    );
    expect(save.daily.streak.current).toBe(2);
    expect(save.daily.streak.lastDay).toBe("2026-12-13");
    expect(save.daily.streak.longest).toBe(12);
    expect(save.daily.streak.medallions).toEqual([3, 7]);
  });

  it("takes the settings of the preferred side only", () => {
    const local = { ...defaultSave(), settings: { ...defaultSave().settings, leftHanded: true } };
    const server = { ...defaultSave(), settings: { ...defaultSave().settings, largeIndex: true } };
    expect(mergeSaves(local, server, { prefer: "local" }).save.settings.leftHanded).toBe(true);
    const cloud = mergeSaves(local, server, { prefer: "server" }).save.settings;
    expect(cloud.largeIndex).toBe(true);
    expect(cloud.leftHanded).toBe(false);
  });

  it("is idempotent and symmetric for progress", () => {
    const a = withStars(savedProgress(4, 2), 5);
    const b = withStars(savedProgress(9, 6), 6);
    const ab = mergeSaves(a, b, { prefer: "local" }).save;
    const ba = mergeSaves(b, a, { prefer: "local" }).save;
    expect(ab.stats).toEqual(ba.stats);
    expect(ab.stars).toEqual(ba.stars);
    expect(mergeSaves(ab, ab, { prefer: "local" }).save).toEqual(ab);
  });
});

describe("merging a game in progress", () => {
  const early = gameInProgress(0, 5);
  const later = gameInProgress(0, 12);
  const other = gameInProgress(1, 6);

  it("keeps the one that exists when only one side has a game and nothing is known of the past", () => {
    const withIt = withGame(defaultSave(), "klondike", early);
    expect(mergeSaves(withIt, defaultSave(), { prefer: "local" }).save.games.klondike).toEqual(
      early,
    );
    expect(mergeSaves(defaultSave(), withIt, { prefer: "local" }).save.games.klondike).toEqual(
      early,
    );
  });

  it("takes the longer line of the same game", () => {
    const a = withGame(defaultSave(), "klondike", early);
    const b = withGame(defaultSave(), "klondike", later);
    const merged = mergeSaves(a, b, { prefer: "local" });
    expect(merged.save.games.klondike?.moves).toBe(later.moves);
    expect(merged.conflicts).toEqual([]);
  });

  it("does not bring back a game this device finished since the last sync", () => {
    const base = basePrints(withGame(defaultSave(), "klondike", early));
    const local = defaultSave();
    const server = withGame(defaultSave(), "klondike", early);
    const merged = mergeSaves(local, server, { prefer: "local", base });
    expect(merged.save.games.klondike).toBeNull();
    expect(merged.conflicts).toEqual([]);
  });

  it("takes a game the other device started since the last sync", () => {
    const base = basePrints(defaultSave());
    const merged = mergeSaves(defaultSave(), withGame(defaultSave(), "klondike", other), {
      prefer: "local",
      base,
    });
    expect(merged.save.games.klondike?.seed).toBe(other.seed);
  });

  it("drops a game the other device finished when this one did not touch it", () => {
    const local = withGame(defaultSave(), "klondike", early);
    const base = basePrints(local);
    const merged = mergeSaves(local, defaultSave(), { prefer: "local", base });
    expect(merged.save.games.klondike).toBeNull();
  });

  it("reports two different games as a conflict and lets `prefer` decide", () => {
    const local = withGame(defaultSave(), "klondike", early);
    const server = withGame(defaultSave(), "klondike", other);
    const base = basePrints(defaultSave());
    const device = mergeSaves(local, server, { prefer: "local", base });
    const cloud = mergeSaves(local, server, { prefer: "server", base });
    expect(device.conflicts).toEqual(["klondike"]);
    expect(device.save.games.klondike?.seed).toBe(early.seed);
    expect(cloud.save.games.klondike?.seed).toBe(other.seed);
  });

  it("still merges the progress when games conflict", () => {
    const local = withGame(savedProgress(3, 1), "klondike", early);
    const server = withGame(savedProgress(7, 5), "klondike", other);
    const merged = mergeSaves(local, server, { prefer: "local" });
    expect(merged.save.stats[KEY]?.played).toBe(7);
    expect(merged.save.stats[KEY]?.won).toBe(5);
  });
});

describe("fingerprints", () => {
  it("ignores the play-time counter of a game in progress but not its moves", () => {
    const a = withGame(defaultSave(), "klondike", gameInProgress(0, 5, 10));
    const b = withGame(defaultSave(), "klondike", gameInProgress(0, 5, 99));
    const c = withGame(defaultSave(), "klondike", gameInProgress(0, 6, 10));
    expect(saveHash(a)).toBe(saveHash(b));
    expect(saveHash(a)).not.toBe(saveHash(c));
    expect(gamePrint(null)).toBeNull();
  });

  it("knows an untouched save from one with progress", () => {
    expect(hasProgress(defaultSave())).toBe(false);
    expect(hasProgress({ ...defaultSave(), onboardingDone: true })).toBe(false);
    expect(hasProgress(savedProgress(1, 0))).toBe(true);
    expect(hasProgress(withGame(defaultSave(), "klondike", gameInProgress(0, 3)))).toBe(true);
  });
});
