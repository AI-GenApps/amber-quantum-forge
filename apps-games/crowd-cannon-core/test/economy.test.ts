import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CHAMPION_COUNT, LEVEL_COUNT } from "../src/constants";
import {
  BUILDING_INFO,
  BUILDINGS,
  baseCoins,
  buildingCost,
  CHAMPION_INFO,
  coinsFor,
  dailyCoins,
  dailyGems,
  expectedLoadout,
  FIRST_CLEAR_TOTAL,
  gemsFor,
  isBossLevel,
  rawCoins,
  TRACK_COST,
  TRACKS,
  totalSinks,
  trackCost,
} from "../src/economy";
import { FIRE_INTERVALS, isLoadout, MAX_TRACK_LEVEL } from "../src/loadout";

const DOC = join(
  import.meta.dirname,
  "..",
  "..",
  "..",
  ".agents",
  "games",
  "crowd-cannon",
  "economy.md",
);
const doc = existsSync(DOC) ? readFileSync(DOC, "utf8") : "";
const numbers = (text: string): number[] => (text.match(/\d+/g) ?? []).map(Number);
const rowOf = (name: string): string[] =>
  (doc.split("\n").find((line) => line.startsWith(`| ${name}`)) ?? "")
    .split("|")
    .map((c) => c.trim());

describe("coins and gems", () => {
  it("pay 30 + 6L, doubled on bosses, by stars and replay", () => {
    expect(baseCoins(1)).toBe(36);
    expect(baseCoins(60)).toBe(780);
    expect(baseCoins(15)).toBe(240);
    expect([15, 30, 45, 60].every(isBossLevel)).toBe(true);
    expect(rawCoins(10, 1, 0)).toBe(90);
    expect(rawCoins(10, 2, 0)).toBe(112);
    expect(rawCoins(10, 3, 0)).toBe(135);
    expect(rawCoins(10, 3, 1)).toBe(45);
    expect(rawCoins(10, 3, 2)).toBe(22);
    expect(rawCoins(10, 1, 3)).toBe(36);
    expect(rawCoins(10, 0, 0)).toBe(0);
  });

  it("add the Coin Mint bonus and total 13 800 and 20 700 over the campaign", () => {
    expect(coinsFor(10, 1, 0, 5)).toBe(108);
    expect(FIRST_CLEAR_TOTAL(1)).toBe(13_800);
    expect(FIRST_CLEAR_TOTAL(3)).toBe(20_700);
  });

  it("give gems for the first 3 stars and the first boss clear only", () => {
    expect(gemsFor(10, 3, 0)).toBe(1);
    expect(gemsFor(10, 3, 3)).toBe(0);
    expect(gemsFor(10, 2, 0)).toBe(0);
    expect(gemsFor(15, 1, 0)).toBe(5);
    expect(gemsFor(15, 3, 0)).toBe(6);
    expect(gemsFor(15, 3, 1)).toBe(1);
  });

  it("pay the daily 100 + 20 x streak, gems 1 plus 2 on every 7th day", () => {
    expect(dailyCoins(1, 0, 0)).toBe(120);
    expect(dailyCoins(7, 0, 0)).toBe(240);
    expect(dailyCoins(30, 0, 0)).toBe(240);
    expect(dailyCoins(7, 5, 5)).toBe(Math.floor((240 * (100 + 20 + 75)) / 100));
    expect(dailyGems(1, 0)).toBe(1);
    expect(dailyGems(7, 0)).toBe(3);
    expect(dailyGems(14, 5)).toBe(4);
  });
});

describe("upgrade curves", () => {
  it("track costs grow and match the doc's list", () => {
    for (const track of TRACKS) {
      const costs = Array.from({ length: 10 }, (_, n) => trackCost(track, n));
      expect(costs).toEqual([...costs].sort((a, b) => a - b));
      expect(costs.every((c) => c % 5 === 0)).toBe(true);
    }
    expect(Array.from({ length: 10 }, (_, n) => trackCost("fire", n))).toEqual([
      50, 65, 85, 115, 150, 200, 265, 350, 460, 610,
    ]);
    expect(() => trackCost("fire", 10)).toThrow(RangeError);
    expect(() => buildingCost("forge", 6)).toThrow(RangeError);
  });

  it("the sinks total 7925 + 3400 + 16250 coins", () => {
    expect(totalSinks()).toEqual({ tracks: 7925, champions: 3400, buildings: 16_250 });
  });

  it("building level k costs base x [1,2,4,7,11]", () => {
    expect(BUILDINGS.map((id) => buildingCost(id, 5))).toEqual(
      BUILDINGS.map((id) => BUILDING_INFO[id].base * 11),
    );
    expect(buildingCost("forge", 1)).toBe(80);
    expect(buildingCost("beacon", 3)).toBe(440);
  });

  it("the expected loadout rises with the level and stays valid", () => {
    expect(expectedLoadout(10).fire).toBe(0);
    expect(expectedLoadout(30).fire).toBe(5);
    expect(expectedLoadout(60).fire).toBe(8);
    expect(expectedLoadout(1).champion).toBe(0);
    expect(expectedLoadout(4).champion).toBe(1);
    expect(expectedLoadout(60).champion).toBe(CHAMPION_COUNT);
    for (let id = 1; id <= LEVEL_COUNT; id += 1) expect(isLoadout(expectedLoadout(id))).toBe(true);
  });
});

describe("economy.md and the code agree", () => {
  it.skipIf(doc === "")("track rows: base, ratio, costs and total", () => {
    const names = {
      fire: "Fire rate",
      hp: "Unit HP",
      crowd: "Starting crowd",
      charge: "Charge speed",
    } as const;
    for (const track of TRACKS) {
      const cells = rowOf(names[track]);
      expect(Number(cells[3])).toBe(TRACK_COST[track].base);
      expect(Number(cells[4])).toBe(TRACK_COST[track].ratio);
      const costs = numbers(cells[5] ?? "");
      expect(costs).toEqual(Array.from({ length: 10 }, (_, n) => trackCost(track, n)));
      expect(Number(cells[6])).toBe(costs.reduce((a, b) => a + b, 0));
    }
  });

  it.skipIf(doc === "")("fire intervals", () => {
    const text = doc.split("\n").find((l) => l.startsWith("| Fire rate")) ?? "";
    expect(numbers(text.split("|")[2]?.split("n = 0..10")[0] ?? "")).toEqual([...FIRE_INTERVALS]);
  });

  it("every fire purchase makes the horn strictly faster", () => {
    expect(FIRE_INTERVALS).toHaveLength(MAX_TRACK_LEVEL + 1);
    for (let n = 1; n < FIRE_INTERVALS.length; n += 1) {
      expect(FIRE_INTERVALS[n] as number).toBeLessThan(FIRE_INTERVALS[n - 1] as number);
    }
  });

  it.skipIf(doc === "")("building rows: unlock level, base cost, costs and total", () => {
    const names = {
      forge: "Lantern Forge",
      muster: "Muster Hall",
      spire: "Charge Spire",
      wall: "Bulwark Wall",
      mint: "Coin Mint",
      chrono: "Chronometer",
      greenhouse: "Greenhouse",
      beacon: "Beacon Tower",
    } as const;
    for (const id of BUILDINGS) {
      const cells = rowOf(names[id]);
      expect(Number(cells[3])).toBe(BUILDING_INFO[id].unlock);
      expect(Number(cells[4])).toBe(BUILDING_INFO[id].base);
      const costs = numbers(cells[5] ?? "");
      expect(costs).toEqual([1, 2, 3, 4, 5].map((k) => buildingCost(id, k)));
      expect(Number(cells[6])).toBe(costs.reduce((a, b) => a + b, 0));
    }
  });

  it.skipIf(doc === "")("champion unlock levels and prices", () => {
    const names = ["Kiln Golem", "Lumen Weaver", "Sunlance Knight", "Hush Bell", "Gale Heron"];
    names.forEach((name, i) => {
      const cells = rowOf(name);
      expect(numbers(cells[2] ?? "")).toEqual([CHAMPION_INFO[i]?.unlock]);
      expect(Number(cells[3])).toBe(CHAMPION_INFO[i]?.coins);
    });
  });

  it.skipIf(doc === "")("the stated totals", () => {
    const sinks = totalSinks();
    expect(doc).toContain(`**${sinks.tracks}**`);
    expect(doc).toContain(`**${sinks.buildings.toLocaleString("en-US").replace(",", " ")}**`);
    expect(doc).toContain(
      `**${(sinks.tracks + sinks.champions + sinks.buildings).toLocaleString("en-US").replace(",", " ")}**`,
    );
    expect(doc).toContain("**13 800**");
    expect(doc).toContain("**20 700**");
  });
});
