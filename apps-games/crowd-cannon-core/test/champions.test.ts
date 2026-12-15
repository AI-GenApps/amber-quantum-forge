import { describe, expect, it } from "vitest";
import { createBattle } from "../src/battle";
import { BELL_HOLD, HERON_TICKS, KNIGHT_LANCE, WEAVER_TICKS } from "../src/champions";
import {
  BELL,
  CHARGE_MAX,
  GOLEM,
  HERON,
  KNIGHT,
  MAX_FRIENDLY_UNITS,
  WEAVER,
} from "../src/constants";
import { step } from "../src/step";
import { addEnemy, addGlim, emptyBattle, fullCharge, IDLE, makeLevel, run } from "./helpers";

const FIRE = { aimX: 512, fireChampion: true, swap: false } as const;

const withChampion = (champion: number, level = makeLevel()) => {
  const b = emptyBattle(level, { champion });
  fullCharge(b);
  return b;
};

describe("releasing a champion", () => {
  it("needs a full meter, an equipped champion and a free slot", () => {
    const none = emptyBattle(makeLevel(), { champion: 0 });
    fullCharge(none);
    step(none, FIRE);
    expect(none.chKind).toBe(0);
    const low = emptyBattle(makeLevel(), { champion: GOLEM });
    low.charge = CHARGE_MAX - 1000;
    step(low, FIRE);
    expect(low.chKind).toBe(0);
    const ready = withChampion(GOLEM);
    step(ready, FIRE);
    expect(ready.chKind).toBe(GOLEM);
    expect(ready.charge).toBeLessThan(200);
    fullCharge(ready);
    step(ready, FIRE);
    expect(ready.charge).toBe(CHARGE_MAX); // only one champion at a time; the meter holds at full
  });

  it("a tap without a full meter does nothing", () => {
    const b = emptyBattle(makeLevel(), { champion: KNIGHT });
    step(b, FIRE);
    expect(b.chKind).toBe(0);
  });
});

describe("Kiln Golem", () => {
  it("walks up, hits what it touches and quakes every 90 ticks", () => {
    const b = withChampion(GOLEM);
    step(b, FIRE);
    const startY = b.chY;
    addEnemy(b, 2, 500, 1000);
    addEnemy(b, 0, 560, 1000);
    run(b, 30);
    expect(b.chY).toBeLessThan(startY);
    run(b, 400);
    // the quake (30) and the touches (20) must have killed the Murkling and hurt the Hulk
    expect(b.ex.length === 0 || (b.ehp[0] as number) < 80).toBe(true);
  });

  it("quake hurts every enemy in radius 150 and spares the rest", () => {
    const b = withChampion(GOLEM);
    step(b, FIRE);
    b.chY = 1000 * 256;
    addEnemy(b, 2, 500 + 100, 1000 - 10);
    addEnemy(b, 2, 500 + 300, 1000);
    b.chT = 89;
    b.chHp = 100_000;
    step(b, IDLE);
    expect(b.ehp[0]).toBeLessThan(80);
    expect(b.ehp[1]).toBe(80);
  });

  it("stops at the tower and pounds it", () => {
    const b = withChampion(GOLEM);
    step(b, FIRE);
    b.chY = 290 * 256;
    const before = b.towerHp;
    run(b, 12);
    expect(b.chY).toBe(290 * 256);
    expect(b.towerHp).toBeLessThanOrEqual(before - 20);
  });
});

describe("Lumen Weaver", () => {
  it("blooms 40 glims in a fan, half warm and half cool", () => {
    const b = withChampion(WEAVER);
    step(b, FIRE);
    expect(b.gx.length).toBe(40);
    expect(b.gt.filter((t) => t === 1).length).toBe(20);
    expect(new Set(b.gvx).size).toBe(40);
  });

  it("never passes the 400 glim cap", () => {
    const b = withChampion(WEAVER);
    for (let i = 0; i < 390; i += 1) addGlim(b, 100 + (i % 800), 1200);
    step(b, FIRE);
    expect(b.gx.length).toBeLessThanOrEqual(MAX_FRIENDLY_UNITS);
  });

  it("halves the fire interval for 360 ticks, then ends", () => {
    const b = createBattle(makeLevel(), { ...emptyBattle().load, champion: WEAVER }, 1);
    b.gx.length = 0;
    const fired = (ticks: number): number => {
      const before = b.gx.length + 0;
      run(b, ticks);
      return b.gx.length - before;
    };
    fullCharge(b);
    step(b, FIRE);
    const afterBloom = b.gx.length;
    run(b, 100);
    expect(b.chKind).toBe(WEAVER);
    expect(b.gx.length - afterBloom).toBeGreaterThan(15); // haste: 100 ticks / 5 = 20
    run(b, WEAVER_TICKS);
    expect(b.chKind).toBe(0);
    expect(fired(100)).toBeLessThanOrEqual(11);
  });
});

describe("Sunlance Knight", () => {
  it("pierces: each enemy takes 40 once and the knight keeps going", () => {
    const b = withChampion(KNIGHT);
    step(b, FIRE);
    addEnemy(b, 2, 500, 1200);
    addEnemy(b, 2, 500, 900);
    run(b, 80);
    expect(b.ehp[0]).toBe(40);
    expect(b.ehp[1]).toBe(40);
    expect(b.chKind).toBe(KNIGHT);
    run(b, 40);
    expect(b.ehp[0]).toBe(40);
  });

  it("strikes the tower for 1200 through the shield and vanishes", () => {
    const b = withChampion(KNIGHT, makeLevel({ shield: true }));
    step(b, FIRE);
    const before = b.towerHp;
    run(b, 200);
    expect(b.chKind).toBe(0);
    expect(before - b.towerHp).toBeGreaterThanOrEqual(KNIGHT_LANCE);
  });

  it("does nothing to the tower if it dies on the way", () => {
    const b = withChampion(KNIGHT);
    step(b, FIRE);
    for (let i = 0; i < 20; i += 1) addEnemy(b, 3, 500, 1300 - i * 20, 400);
    run(b, 200);
    expect(b.chKind).toBe(0);
    expect(b.towerHp).toBe(10_000);
  });
});

describe("Hush Bell", () => {
  it("rises, freezes enemies within 320 for the hold, then tolls 20", () => {
    const b = withChampion(BELL);
    step(b, FIRE);
    addEnemy(b, 2, 500, 900);
    addEnemy(b, 2, 900, 600);
    run(b, 90);
    const frozenAt = b.ey[0] as number;
    run(b, 100);
    expect(b.ey[0]).toBe(frozenAt);
    expect((b.ey[1] as number) > 600 * 256).toBe(true);
    run(b, BELL_HOLD);
    expect(b.chKind).toBe(0);
    expect(b.ehp[0]).toBe(60);
    expect(b.ehp[1]).toBe(80);
    const y = b.ey[0] as number;
    run(b, 5);
    expect(b.ey[0]).toBeGreaterThan(y);
  });
});

describe("Gale Heron", () => {
  it("zaps the three enemies nearest the cannon line every 10 ticks", () => {
    const b = withChampion(HERON);
    step(b, FIRE);
    addEnemy(b, 2, 100, 500);
    addEnemy(b, 2, 300, 700);
    addEnemy(b, 2, 500, 900);
    addEnemy(b, 2, 700, 800);
    run(b, 10);
    expect(b.ehp).toEqual([80, 60, 60, 60]);
    run(b, 10);
    expect(b.ehp).toEqual([80, 40, 40, 40]);
  });

  it("lasts 480 ticks and deals up to 2880", () => {
    const b = withChampion(HERON);
    step(b, FIRE);
    for (let i = 0; i < 6; i += 1) addEnemy(b, 3, 100 + i * 100, 400 + i * 10, 3000);
    run(b, HERON_TICKS + 5);
    expect(b.chKind).toBe(0);
    const total = (b.ehp as number[]).reduce((sum, hp) => sum + (3000 - hp), 0);
    expect(total).toBeLessThanOrEqual(2880);
    expect(total).toBeGreaterThan(2500);
  });
});
