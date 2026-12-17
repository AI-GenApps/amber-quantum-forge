import { describe, expect, it } from "vitest";
import { playBot } from "../src/bots";
import {
  ENEMY_HITS,
  LEVEL_COUNT,
  LEVELS_PER_WORLD,
  MAX_GATES,
  WON,
  WORLD_COUNT,
} from "../src/constants";
import { baseCoins, expectedLoadout } from "../src/economy";
import { LEVELS, levelOf, levelSeed } from "../src/levels";
import {
  dailyChampion,
  dailyLoadout,
  dailySeed,
  generateDaily,
  generateLevel,
} from "../src/levels/daily";
import { budgetOf, parOf, towerHitsOf } from "../src/levels/define";
import { validateLevel } from "../src/levels/validate";
import { EMPTY_LOADOUT } from "../src/loadout";

describe("the 60 campaign levels", () => {
  it("are 60 valid levels in 4 worlds of 15, ids in order", () => {
    expect(LEVELS).toHaveLength(LEVEL_COUNT);
    LEVELS.forEach((level, i) => {
      expect(level.id).toBe(i + 1);
      expect(level.world).toBe(Math.floor(i / LEVELS_PER_WORLD) + 1);
      expect(validateLevel(level), `level ${level.id}`).toEqual([]);
      expect(level.gates.length).toBeLessThanOrEqual(MAX_GATES);
    });
    expect(new Set(LEVELS.map((l) => l.world)).size).toBe(WORLD_COUNT);
  });

  it("have bosses on 15, 30, 45 and 60 with phase waves", () => {
    for (const id of [15, 30, 45, 60]) {
      const level = levelOf(id);
      expect(level.boss).toBe(true);
      expect(level.phases.length).toBeGreaterThan(0);
      expect(level.waves.some((w) => w.phase > 0)).toBe(true);
    }
    expect(LEVELS.filter((l) => l.boss)).toHaveLength(4);
  });

  it("introduce their mechanics in the order of the content plan", () => {
    const kinds = (id: number) => new Set(levelOf(id).gates.map((g) => g.kind));
    expect(kinds(1)).toEqual(new Set([0]));
    expect(kinds(4).has(1)).toBe(true); // +N
    expect(LEVELS.slice(0, 15).every((l) => ![2, 3, 4].some((k) => kinds(l.id).has(k as 2)))).toBe(
      true,
    );
    expect(kinds(16).has(2)).toBe(true); // toll
    expect(kinds(17).has(3)).toBe(true); // halving
    expect(levelOf(19).waves.some((w) => w.type === 1)).toBe(true); // crawlers
    expect(levelOf(21).gates.some((g) => g.amp > 0)).toBe(true); // first moving gate
    expect(kinds(31).has(4)).toBe(true); // prism
    expect(levelOf(32).waves.some((w) => w.burrow > 0)).toBe(true); // burrows
    expect(levelOf(39).shield).toBe(false);
    expect(levelOf(40).shield).toBe(true);
    expect(levelOf(46).barriers.length).toBeGreaterThan(0);
    expect(levelOf(9).tint).toBe(false);
    expect(levelOf(10).tint).toBe(true);
    expect(levelOf(5).waves.some((w) => w.type === 2)).toBe(true); // first Hulk
    expect(levelOf(15).waves.some((w) => w.type === 3)).toBe(true); // first Warden
  });

  it("follow the content-plan formulas for tower, budget and par", () => {
    expect(towerHitsOf(1)).toBe(12);
    expect(towerHitsOf(60)).toBe(641);
    expect(towerHitsOf(15)).toBe(Math.round((12 + 70 + 7) * 1.5));
    expect(budgetOf(1)).toBe(9);
    expect(budgetOf(60)).toBe(276);
    expect(parOf(1)).toBe(3660);
    expect(parOf(60)).toBe(7200);
    for (const level of LEVELS) expect(level.par).toBe(parOf(level.id));
  });

  it("get harder: tower HP and enemy strength grow across worlds", () => {
    const mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;
    const hits = (w: number) => mean(LEVELS.filter((l) => l.world === w).map((l) => l.towerHits));
    expect(hits(2)).toBeGreaterThan(hits(1));
    const enemy = (w: number) =>
      mean(
        LEVELS.filter((l) => l.world === w).map((l) =>
          l.waves.reduce((s, x) => s + x.count * (ENEMY_HITS[x.type] as number), 0),
        ),
      );
    expect(enemy(3)).toBeGreaterThan(enemy(1));
    expect(enemy(4)).toBeGreaterThan(enemy(2));
    expect(baseCoins(60)).toBe(780);
  });

  it("are all cleared by the sweeping bot, and the idle bot loses everything after world 1", () => {
    for (const level of LEVELS) {
      const load = expectedLoadout(level.id);
      expect(
        playBot(level, load, levelSeed(level.id), "sweep").status,
        `bot level ${level.id}`,
      ).toBe(WON);
      if (level.id > LEVELS_PER_WORLD) {
        expect(
          playBot(level, load, levelSeed(level.id), "idle").status,
          `idle level ${level.id}`,
        ).not.toBe(WON);
      }
    }
  });

  it("keeps levels 1 to 3 as gentle tutorials and asks for steering from level 4 on (browser QA: not a free win)", () => {
    // The tutorials can be won without moving; level 4, 5 and 12 can no longer be, on any of five seeds.
    const seeds = [0, 7919, 15838, 23757, 31676];
    for (const id of [1, 2, 3]) {
      const level = levelOf(id);
      expect(playBot(level, expectedLoadout(id), levelSeed(id), "idle").status, `idle ${id}`).toBe(
        WON,
      );
    }
    for (const id of [4, 5, 12]) {
      const level = levelOf(id);
      for (const extra of seeds) {
        const seed = extra === 0 ? levelSeed(id) : extra;
        expect(
          playBot(level, expectedLoadout(id), seed, "idle").status,
          `idle ${id} ${seed}`,
        ).not.toBe(WON);
        expect(
          playBot(level, expectedLoadout(id), seed, "sweep").status,
          `sweep ${id} ${seed}`,
        ).toBe(WON);
      }
    }
    // The tutorials stay about as small as they were; levels 4 to 8 are sturdier than the plain formula.
    expect(levelOf(3).towerHits).toBe(towerHitsOf(3) * 3);
    expect(levelOf(4).towerHits).toBeGreaterThan(towerHitsOf(4) * 3);
  });

  it("levelOf refuses ids outside 1..60", () => {
    expect(() => levelOf(0)).toThrow(RangeError);
    expect(() => levelOf(61)).toThrow(RangeError);
    expect(() => levelOf(1.5)).toThrow(RangeError);
  });

  it("levels 1 to 10 are clearable with nothing bought (no upgrades)", () => {
    for (let id = 1; id <= 10; id += 1) {
      expect(playBot(levelOf(id), EMPTY_LOADOUT, levelSeed(id), "sweep").status).toBe(WON);
    }
  });
});

describe("the level schema", () => {
  const good = LEVELS[19];

  it("accepts a valid level and names what is wrong with a broken one", () => {
    expect(validateLevel(good)).toEqual([]);
    expect(validateLevel(null)).toEqual(["level must be an object"]);
    expect(validateLevel({ ...good, towerHits: 0 })).toContain("towerHits must be 1..5000");
    expect(validateLevel({ ...good, id: 61 })).toContain("id must be 0..60");
    expect(validateLevel({ ...good, waves: [] })[0]).toMatch(/waves/);
    const gate = good?.gates[0];
    expect(validateLevel({ ...good, gates: [{ ...gate, kind: 9 }] }).join()).toMatch(/kind/);
    expect(validateLevel({ ...good, gates: [{ ...gate, x0: 0, x1: 50 }] }).join()).toMatch(/width/);
    expect(validateLevel({ ...good, gates: [{ ...gate, y: 100 }] }).join()).toMatch(/gate zone/);
    expect(
      validateLevel({
        ...good,
        gates: [{ ...gate, amp: 150, period: 400, phase: 0, x0: 100, x1: 300 }],
      }).join(),
    ).toMatch(/leaves the arena/);
    expect(validateLevel({ ...good, phases: [30, 60] }).join()).toMatch(/descend/);
    expect(validateLevel({ ...good, gates: Array.from({ length: 9 }, () => gate) }).join()).toMatch(
      /at most 8/,
    );
    const wave = good?.waves[0];
    expect(validateLevel({ ...good, waves: [{ ...wave, phase: 2 }] }).join()).toMatch(/phase/);
    expect(validateLevel({ ...good, waves: [{ ...wave, count: 0 }] }).join()).toMatch(/count/);
    expect(validateLevel({ ...good, barriers: [{ y: 5, x0: 1, x1: 0 }] }).join()).toMatch(
      /barriers/,
    );
  });
});

describe("the daily generator", () => {
  it("is a pure function of the date: same date, same level; other dates differ", () => {
    const a = generateDaily("2026-12-16");
    expect(JSON.stringify(generateDaily("2026-12-16"))).toBe(JSON.stringify(a));
    expect(JSON.stringify(generateDaily("2026-12-17"))).not.toBe(JSON.stringify(a));
    expect(() => generateDaily("2026-13-01")).toThrow(RangeError);
  });

  it("always produces valid levels: 5 to 7 gates, in every world", () => {
    const worlds = new Set<number>();
    for (let i = 0; i < 120; i += 1) {
      const level = generateLevel(i * 7919 + 3);
      expect(validateLevel(level), `seed ${i}`).toEqual([]);
      expect(level.gates.length).toBeGreaterThanOrEqual(5);
      expect(level.gates.length).toBeLessThanOrEqual(7);
      expect(level.id).toBe(0);
      worlds.add(level.world);
    }
    expect(worlds.size).toBe(4);
  });

  it("is fair: the sweeping bot wins every one of 45 consecutive days, the idle bot rarely does", () => {
    let idleWins = 0;
    for (let day = 0; day < 45; day += 1) {
      const date = new Date(Date.UTC(2027, 0, 1 + day)).toISOString().slice(0, 10);
      const seed = dailySeed(date);
      const level = generateDaily(date);
      expect(playBot(level, dailyLoadout(seed), seed, "sweep").status, date).toBe(WON);
      if (playBot(level, dailyLoadout(seed), seed, "idle").status === WON) idleWins += 1;
    }
    expect(idleWins).toBeLessThan(15);
  });

  it("gives the day's champion by seed and a fixed loadout", () => {
    expect(new Set([0, 1, 2, 3, 4].map(dailyChampion))).toEqual(new Set([1, 2, 3, 4, 5]));
    const l = dailyLoadout(7);
    expect([l.fire, l.hp, l.crowd, l.charge, l.forge, l.muster]).toEqual([4, 2, 3, 3, 0, 0]);
  });
});
