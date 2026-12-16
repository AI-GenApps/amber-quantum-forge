import { describe, expect, it } from "vitest";
import { LEVEL_COUNT } from "../src/constants";
import {
  buyBuilding,
  buyChampion,
  buySkin,
  buyTrack,
  completeDaily,
  completeLevel,
  dailyReward,
  dayNumber,
  equipChampion,
  equipSkin,
  highestCleared,
  isLevelUnlocked,
  loadoutOf,
  mergeSaves,
  nextBestUpgrade,
  totalStars,
} from "../src/progress";
import {
  emptySave,
  MAX_DAILY_HISTORY,
  MIGRATIONS,
  migrateSave,
  SAVE_VERSION,
  type Save,
  validateSave,
} from "../src/save";

const rich = (patch: Partial<Save> = {}): Save => ({
  ...emptySave(),
  coins: 100_000,
  gems: 500,
  ...patch,
});
const cleared = (upTo: number): Save => {
  let save = rich();
  for (let level = 1; level <= upTo; level += 1) save = completeLevel(save, level, 1, 1000);
  return { ...save, coins: 100_000 };
};

describe("save schema", () => {
  it("an empty save is valid and round-trips through JSON", () => {
    const save = emptySave();
    expect(save.version).toBe(SAVE_VERSION);
    expect(save.stars).toHaveLength(LEVEL_COUNT);
    const result = validateSave(JSON.parse(JSON.stringify(save)));
    expect(result).toEqual({ ok: true, value: save });
  });

  it("rejects what is not a save, with a reason", () => {
    for (const bad of [null, 5, "x", [], {}, { version: 0 }, { version: 1.5 }]) {
      const result = validateSave(bad);
      expect(result.ok).toBe(false);
    }
    expect(validateSave({ ...emptySave(), version: 2 })).toEqual({
      ok: false,
      error: "save is from a newer version",
    });
  });

  it("rejects each kind of corruption", () => {
    const base = emptySave();
    const bads: Record<string, unknown> = {
      coins: { ...base, coins: -1 },
      float: { ...base, gems: 1.5 },
      stars: { ...base, stars: base.stars.slice(1) },
      starsMax: { ...base, stars: base.stars.map(() => 4) },
      scores: { ...base, bestScore: "x" },
      tracks: { ...base, tracks: { ...base.tracks, fire: 11 } },
      buildings: { ...base, buildings: { ...base.buildings, forge: 6 } },
      champions: { ...base, champions: [true] },
      equipped: { ...base, equippedChampion: 2 },
      skins: { ...base, skins: [false, false, false] },
      skin: { ...base, skin: 1 },
      streak: { ...base, dailyStreak: -3 },
      date: { ...base, lastDailyDate: "2026-02-30" },
      history: { ...base, dailyBestByDate: { "not-a-date": 5 } },
      settings: { ...base, settings: { sound: 1 } },
    };
    for (const [name, bad] of Object.entries(bads)) {
      expect(validateSave(bad).ok, name).toBe(false);
    }
  });

  it("accepts a played save and normalises it", () => {
    const save = completeDaily(completeLevel(emptySave(), 3, 2, 5000), "2026-12-16", 9000);
    expect(validateSave(save)).toEqual({ ok: true, value: save });
  });
});

describe("save migrations", () => {
  it("runs the steps in order up to the target version", () => {
    const steps = {
      1: (old: Record<string, unknown>) => ({ ...old, version: 2, a: 1 }),
      2: (old: Record<string, unknown>) => ({ ...old, version: 3, b: (old.a as number) + 1 }),
    };
    expect(migrateSave({ version: 1 }, steps, 3)).toEqual({
      ok: true,
      value: { version: 3, a: 1, b: 2 },
    });
    expect(migrateSave({ version: 3, z: 0 }, steps, 3)).toEqual({
      ok: true,
      value: { version: 3, z: 0 },
    });
  });

  it("refuses newer saves, unknown versions and gaps", () => {
    expect(migrateSave({ version: 4 }, {}, 3).ok).toBe(false);
    expect(migrateSave({ version: "1" }, {}, 3).ok).toBe(false);
    expect(migrateSave({ version: 1 }, {}, 3)).toEqual({
      ok: false,
      error: "no migration from version 1",
    });
    expect(migrateSave({ version: 1 }, { 1: () => 5 }, 2).ok).toBe(false);
  });

  it("the shipped table reaches the shipped version", () => {
    expect(
      Object.keys(MIGRATIONS)
        .map(Number)
        .every((v) => v < SAVE_VERSION),
    ).toBe(true);
  });
});

describe("progress", () => {
  it("levels unlock in order", () => {
    const save = completeLevel(emptySave(), 1, 1, 100);
    expect(isLevelUnlocked(save, 1)).toBe(true);
    expect(isLevelUnlocked(save, 2)).toBe(true);
    expect(isLevelUnlocked(save, 3)).toBe(false);
    expect(isLevelUnlocked(save, 61)).toBe(false);
    expect(highestCleared(save)).toBe(1);
  });

  it("pays first clears, star upgrades and 40 % replays", () => {
    let save = completeLevel(emptySave(), 10, 1, 1000);
    expect(save.coins).toBe(90);
    save = completeLevel(save, 10, 3, 2000);
    expect(save.coins).toBe(90 + 45);
    expect(save.gems).toBe(1);
    expect(save.stars[9]).toBe(3);
    expect(save.bestScore[9]).toBe(2000);
    save = completeLevel(save, 10, 1, 500);
    expect(save.coins).toBe(90 + 45 + 36);
    expect(save.stars[9]).toBe(3);
    expect(save.bestScore[9]).toBe(2000);
    expect(completeLevel(save, 10, 0, 0)).toBe(save);
    expect(totalStars(save)).toBe(3);
  });

  it("buys cannon tracks and refuses when poor or maxed", () => {
    const buy = buyTrack(rich(), "fire");
    expect(buy.ok && buy.save.tracks.fire).toBe(1);
    expect(buy.ok && buy.save.coins).toBe(100_000 - 50);
    expect(buyTrack({ ...emptySave(), coins: 49 }, "fire")).toEqual({
      ok: false,
      error: "not enough coins",
    });
    expect(buyTrack(rich({ tracks: { fire: 10, hp: 0, crowd: 0, charge: 0 } }), "fire").ok).toBe(
      false,
    );
  });

  it("buys buildings only once their level is cleared", () => {
    expect(buyBuilding(rich(), "forge")).toEqual({ ok: false, error: "building is not unlocked" });
    const ok = buyBuilding(cleared(2), "forge");
    expect(ok.ok && ok.save.buildings.forge).toBe(1);
    expect(ok.ok && ok.save.coins).toBe(100_000 - 80);
    expect(buyBuilding(cleared(2), "beacon").ok).toBe(false);
  });

  it("buys and equips champions, free Golem after level 3", () => {
    expect(buyChampion(rich(), 1).ok).toBe(false);
    const golem = buyChampion(cleared(3), 1);
    expect(golem.ok && golem.save.champions[0]).toBe(true);
    expect(golem.ok && golem.save.coins).toBe(100_000);
    expect(golem.ok && golem.save.equippedChampion).toBe(1);
    expect(buyChampion(cleared(12), 2).ok).toBe(true);
    expect(buyChampion(cleared(12), 3).ok).toBe(false);
    expect(buyChampion(cleared(3), 6).ok).toBe(false);
    if (!golem.ok) throw new Error("golem");
    expect(buyChampion(golem.save, 1).ok).toBe(false);
    expect(equipChampion(golem.save, 2).ok).toBe(false);
    expect(equipChampion(golem.save, 0).ok).toBe(true);
  });

  it("buys cosmetic skins with gems only", () => {
    expect(buySkin(emptySave(), 1)).toEqual({ ok: false, error: "not enough gems" });
    const bought = buySkin(rich(), 2);
    expect(bought.ok && bought.save.gems).toBe(440);
    if (!bought.ok) throw new Error("skin");
    expect(equipSkin(bought.save, 2).ok).toBe(true);
    expect(equipSkin(emptySave(), 1).ok).toBe(false);
    expect(buySkin(bought.save, 2).ok).toBe(false);
    expect(buySkin(emptySave(), 3).ok).toBe(false);
  });

  it("builds the campaign loadout from tracks, buildings and the equipped champion", () => {
    const load = loadoutOf({
      ...cleared(3),
      tracks: { fire: 3, hp: 2, crowd: 1, charge: 4 },
      buildings: { ...emptySave().buildings, forge: 2, mint: 5 },
      champions: [true, false, false, false, false],
      equippedChampion: 1,
    });
    expect([load.fire, load.hp, load.crowd, load.charge, load.forge, load.champion]).toEqual([
      3, 2, 1, 4, 2, 1,
    ]);
  });

  it("suggests the cheapest next upgrade", () => {
    expect(nextBestUpgrade(emptySave())).toEqual({ kind: "track", id: "crowd", cost: 30 });
    expect(nextBestUpgrade(cleared(2))?.cost).toBe(30);
  });
});

describe("daily rewards and streaks", () => {
  it("the first win of a day pays and extends the streak; a repeat only raises the best", () => {
    let save = completeDaily(emptySave(), "2026-12-14", 8000);
    expect(save.dailyStreak).toBe(1);
    expect(save.coins).toBe(120);
    save = completeDaily(save, "2026-12-15", 8100);
    expect(save.dailyStreak).toBe(2);
    expect(save.coins).toBe(120 + 140);
    const again = completeDaily(save, "2026-12-15", 9000);
    expect(again.coins).toBe(save.coins);
    expect(again.dailyBestByDate["2026-12-15"]).toBe(9000);
    expect(completeDaily(save, "2026-12-17", 1).dailyStreak).toBe(1);
    expect(completeDaily(save, "bad", 1)).toBe(save);
  });

  it("the shown reward is the one the win pays: the paid day is not shown with the next day's amount", () => {
    const fresh = emptySave();
    // Zero streak: 120 before the try, and exactly 120 is paid.
    expect(dailyReward(fresh, "2026-12-16").coins).toBe(120);
    const paid = completeDaily(fresh, "2026-12-16", 8000);
    expect(paid.coins - fresh.coins).toBe(120);
    // The same date after payment still reports what was paid, never tomorrow's 140.
    expect(dailyReward(paid, "2026-12-16").coins).toBe(120);
    expect(dailyReward(paid, "2026-12-17").coins).toBe(140);
    // A missed day resets the streak, so the reward falls back to 120 and so does the preview.
    expect(dailyReward(paid, "2026-12-19").coins).toBe(120);
    expect(completeDaily(paid, "2026-12-19", 1).coins - paid.coins).toBe(120);
    // The preview always equals the payout, with buildings and the one-gem rule included.
    const built = { ...paid, buildings: { ...paid.buildings, mint: 2, greenhouse: 1 } };
    const preview = dailyReward(built, "2026-12-17");
    const after = completeDaily(built, "2026-12-17", 5);
    expect(after.coins - built.coins).toBe(preview.coins);
    expect(after.gems - built.gems).toBe(preview.gems);
  });

  it("keeps only the newest 30 dates", () => {
    let save = emptySave();
    for (let day = 0; day < 40; day += 1) {
      save = completeDaily(
        save,
        new Date(Date.UTC(2027, 0, 1 + day)).toISOString().slice(0, 10),
        100 + day,
      );
    }
    expect(Object.keys(save.dailyBestByDate)).toHaveLength(MAX_DAILY_HISTORY);
    expect(save.dailyStreak).toBe(40);
    expect(validateSave(save).ok).toBe(true);
  });
});

describe("merging saves", () => {
  it("keeps the best of every number so a sync never loses progress", () => {
    const a = completeLevel(completeLevel(emptySave(), 1, 3, 500), 2, 1, 100);
    const b = {
      ...completeLevel(emptySave(), 1, 1, 900),
      coins: 5000,
      tracks: { fire: 4, hp: 0, crowd: 0, charge: 0 },
    };
    const merged = mergeSaves(a, b);
    expect(merged.stars.slice(0, 2)).toEqual([3, 1]);
    expect(merged.bestScore[0]).toBe(900);
    expect(merged.coins).toBe(5000);
    expect(merged.tracks.fire).toBe(4);
    expect(validateSave(merged).ok).toBe(true);
    expect(mergeSaves(a, a)).toEqual(a);
  });

  it("merges owned champions, skins and the daily streak of the later save", () => {
    const a = {
      ...completeDaily(emptySave(), "2026-12-10", 1),
      champions: [true, false, false, false, false],
      equippedChampion: 1,
    };
    const b = { ...completeDaily(emptySave(), "2026-12-12", 1), skins: [true, true, false] };
    const merged = mergeSaves(a, b);
    expect(merged.champions[0]).toBe(true);
    expect(merged.skins[1]).toBe(true);
    expect(merged.lastDailyDate).toBe("2026-12-12");
    expect(merged.equippedChampion).toBe(1);
    expect(validateSave(merged).ok).toBe(true);
  });
});

describe("dayNumber", () => {
  it("counts days since the epoch like the calendar does", () => {
    expect(dayNumber("1970-01-01")).toBe(0);
    expect(dayNumber("2026-12-16")).toBe(Math.floor(Date.UTC(2026, 11, 16) / 86_400_000));
    expect(dayNumber("2028-03-01") - dayNumber("2028-02-28")).toBe(2);
    expect(dayNumber("2027-01-01") - dayNumber("2026-12-31")).toBe(1);
    expect(dayNumber("2000-03-01") - dayNumber("2000-02-29")).toBe(1);
  });
});
