import { describe, expect, it } from "vitest";
import { createBattle, hashBattle } from "../src/battle";
import { CHARGE_MAX, LOST, MAX_RUN_TICKS, PLAYING, WON } from "../src/constants";
import { EMPTY_LOADOUT } from "../src/loadout";
import { resultOf } from "../src/result";
import { aimToX, starsOf, step } from "../src/step";
import { addEnemy, addGlim, emptyBattle, makeLevel, run } from "./helpers";

describe("the cannon", () => {
  it("moves toward the aim at 16 units a tick and stops there", () => {
    const b = emptyBattle();
    step(b, { aimX: 0, fireChampion: false });
    expect(b.cx / 256).toBe(484);
    run(b, 60, { aimX: 0, fireChampion: false });
    expect(b.cx / 256).toBe(60);
    run(b, 80, { aimX: 1023, fireChampion: false });
    expect(b.cx / 256).toBe(940);
    expect(aimToX(512)).toBe(500 * 256);
  });

  it("fires one glim every fireInterval ticks (6 a second at level 0)", () => {
    const b = createBattle(makeLevel(), EMPTY_LOADOUT, 1);
    const crowd = b.gx.length;
    expect(crowd).toBe(6);
    b.gx.length = b.gy.length = b.gpy.length = b.gvx.length = b.gvy.length = 0;
    b.ghp.length = b.gt.length = b.gs.length = b.gm.length = 0;
    run(b, 60);
    expect(b.gx.length).toBe(6);
  });

  it("fires faster with a higher fire level and the Lantern Forge", () => {
    const base = createBattle(makeLevel(), { ...EMPTY_LOADOUT, fire: 10 }, 1);
    expect(base.stats.fireInterval).toBe(50);
    const forged = createBattle(makeLevel(), { ...EMPTY_LOADOUT, forge: 5 }, 1);
    expect(forged.stats.fireBonus).toBe(10);
  });

  it("starts with 6 + 2 x crowd level + Muster Hall glims", () => {
    expect(createBattle(makeLevel(), { ...EMPTY_LOADOUT, crowd: 10, muster: 5 }, 1).gx.length).toBe(
      31,
    );
  });

  it("Lantern Swap flips the tint with a 20-tick cooldown, and only on tinted levels", () => {
    const b = emptyBattle();
    step(b, { aimX: 512, fireChampion: false, swap: true });
    expect(b.tint).toBe(1);
    step(b, { aimX: 512, fireChampion: false, swap: true });
    expect(b.tint).toBe(1);
    run(b, 20);
    step(b, { aimX: 512, fireChampion: false, swap: true });
    expect(b.tint).toBe(0);
    const plain = emptyBattle(makeLevel({ tint: false }));
    step(plain, { aimX: 512, fireChampion: false, swap: true });
    expect(plain.tint).toBe(0);
  });
});

describe("collisions", () => {
  it("a glim and a Murkling cancel each other", () => {
    const b = emptyBattle();
    addGlim(b, 500, 800);
    addEnemy(b, 0, 500, 797);
    run(b, 1);
    expect(b.gx.length).toBe(0);
    expect(b.ex.length).toBe(0);
    expect(b.kills).toBe(1);
  });

  it("units that do not touch pass each other", () => {
    const b = emptyBattle();
    addGlim(b, 100, 800);
    addEnemy(b, 0, 600, 800);
    run(b, 1);
    expect(b.gx.length).toBe(1);
    expect(b.ex.length).toBe(1);
  });

  it("a Hulk absorbs exactly 8 glims", () => {
    const b = emptyBattle();
    for (let i = 0; i < 10; i += 1) addGlim(b, 495 + i, 800);
    addEnemy(b, 2, 500, 797);
    run(b, 1);
    expect(b.ex.length).toBe(0);
    expect(b.gx.length).toBe(2);
  });

  it("a Warden absorbs exactly 20 glims", () => {
    const b = emptyBattle();
    for (let i = 0; i < 24; i += 1) addGlim(b, 480 + i, 800);
    addEnemy(b, 3, 500, 797);
    run(b, 1);
    expect(b.ex.length).toBe(0);
    expect(b.gx.length).toBe(4);
  });

  it("each glim resolves one contact per tick (against the lowest-id enemy)", () => {
    const b = emptyBattle();
    addGlim(b, 500, 800);
    addEnemy(b, 0, 500, 797);
    addEnemy(b, 0, 505, 797);
    run(b, 1);
    expect(b.ex.length).toBe(1);
    expect(b.ex[0]).toBe(505 * 256);
  });

  it("a glim with more hit points survives a Murkling and is spent for 12 ticks", () => {
    const b = emptyBattle(makeLevel(), { hp: 5 });
    addGlim(b, 500, 800, 0, 20);
    addEnemy(b, 0, 500, 797);
    addEnemy(b, 0, 500, 780);
    run(b, 1);
    expect(b.ghp[0]).toBe(10);
    expect(b.gs[0]).toBe(12);
    run(b, 12);
    expect(b.ghp.length).toBe(1);
  });

  it("an enemy reaching the cannon line leaks and costs integrity", () => {
    const b = emptyBattle();
    addEnemy(b, 0, 500, 1679);
    addEnemy(b, 2, 300, 1679);
    addEnemy(b, 3, 700, 1679.5);
    run(b, 1);
    expect(b.integrity).toBe(12 - 1 - 4 - 6);
    expect(b.ex.length).toBe(0);
    expect(b.status).toBe(PLAYING);
  });

  it("a glim reaching the tower hits it for 10, a shielded tower for 5", () => {
    const b = emptyBattle();
    addGlim(b, 500, 262);
    run(b, 1);
    expect(b.towerHp).toBe(10_000 - 10);
    const s = emptyBattle(makeLevel({ shield: true }));
    addGlim(s, 500, 262);
    run(s, 1);
    expect(s.towerHp).toBe(10_000 - 5);
  });

  it("kills feed the charge meter by enemy kind", () => {
    const b = emptyBattle();
    b.charge = 0;
    addGlim(b, 500, 800);
    addEnemy(b, 0, 500, 797);
    run(b, 1);
    expect(b.charge).toBe(300 + 50);
  });
});

describe("enemy waves", () => {
  it("spawns count units of a wave, spacing ticks apart, from the seeded generator", () => {
    const level = makeLevel({
      waves: [{ at: 10, type: 0, count: 3, spacing: 5, x0: 100, x1: 900, phase: 0, burrow: 0 }],
    });
    const b = createBattle(level, EMPTY_LOADOUT, 7);
    run(b, 10);
    expect(b.ex.length).toBe(0);
    run(b, 1);
    expect(b.ex.length).toBe(1);
    run(b, 5);
    expect(b.ex.length).toBe(2);
    run(b, 5);
    expect(b.ex.length).toBe(3);
    run(b, 50);
    expect(b.ex.length).toBe(3);
    expect(b.ex.every((x) => x >= 100 * 256 - 3000 && x <= 900 * 256 + 3000)).toBe(true);
  });

  it("phase waves start when the tower falls under the threshold", () => {
    const level = makeLevel({
      towerHits: 10,
      phases: [50],
      waves: [
        { at: 9000, type: 0, count: 1, spacing: 0, x0: 500, x1: 500, phase: 0, burrow: 0 },
        { at: 0, type: 1, count: 4, spacing: 0, x0: 500, x1: 500, phase: 1, burrow: 0 },
      ],
    });
    const b = createBattle(level, EMPTY_LOADOUT, 1);
    run(b, 5);
    expect(b.ex.length).toBe(0);
    b.towerHp = 50;
    run(b, 2);
    expect(b.phase).toBe(1);
    run(b, 2);
    expect(b.ex.length).toBe(4);
  });

  it("burrows spawn on the flanks", () => {
    const level = makeLevel({
      waves: [{ at: 0, type: 1, count: 2, spacing: 0, x0: 0, x1: 0, phase: 0, burrow: 1 }],
    });
    const b = createBattle(level, EMPTY_LOADOUT, 3);
    run(b, 1);
    expect(b.ex.length).toBe(2);
    expect(b.ex.every((x) => Math.abs(x / 256 - 60) < 2)).toBe(true);
    expect(b.ey.every((y) => y / 256 >= 600 && y / 256 <= 960)).toBe(true);
  });

  it("holds back spawns at the 200 enemy cap", () => {
    const level = makeLevel({
      waves: [{ at: 0, type: 2, count: 300, spacing: 0, x0: 100, x1: 900, phase: 0, burrow: 0 }],
    });
    const b = createBattle(level, EMPTY_LOADOUT, 3);
    run(b, 3);
    expect(b.ex.length).toBe(200);
  });
});

describe("barriers", () => {
  it("absorb glims until their 30 hit points are gone", () => {
    const b = emptyBattle(makeLevel({ barriers: [{ y: 1000, x0: 400, x1: 600 }] }));
    for (let i = 0; i < 5; i += 1) addGlim(b, 450 + i * 20, 1001);
    run(b, 1);
    expect(b.bhp[0]).toBe(0);
    expect(b.gx.length).toBe(2);
    addGlim(b, 500, 1001);
    run(b, 1);
    expect(b.gx.length).toBe(3);
  });
});

describe("win, lose and stars", () => {
  it("wins on the tick the tower reaches 0 and records survivors and stars", () => {
    const b = emptyBattle(makeLevel({ towerHits: 1, par: 3600 }));
    addGlim(b, 500, 262);
    addGlim(b, 520, 600);
    run(b, 1);
    expect(b.status).toBe(WON);
    expect(b.endTick).toBe(1);
    expect(b.survivors).toBe(1);
    expect(b.stars).toBe(3);
  });

  it("loses when the cannon integrity runs out and ignores later steps", () => {
    const b = emptyBattle();
    b.integrity = 1;
    addEnemy(b, 0, 500, 1679);
    run(b, 1);
    expect(b.status).toBe(LOST);
    const hash = hashBattle(b);
    run(b, 10);
    expect(hashBattle(b)).toBe(hash);
  });

  it("loses at the 3 minute cap", () => {
    const b = emptyBattle();
    b.tick = MAX_RUN_TICKS - 1;
    run(b, 1);
    expect(b.status).toBe(LOST);
    expect(b.stars).toBe(0);
  });

  it("awards stars: 1 win, 2 with half the integrity, 3 under par with 80 %", () => {
    const base = (integrity: number, endTick: number): number => {
      const b = emptyBattle(makeLevel({ par: 3600 }));
      b.status = WON;
      b.integrity = integrity;
      b.endTick = endTick;
      return starsOf(b);
    };
    expect(base(5, 100)).toBe(1);
    expect(base(6, 100)).toBe(2);
    expect(base(10, 4000)).toBe(2);
    expect(base(10, 3600)).toBe(3);
    expect(base(9, 3600)).toBe(2);
    const playing = emptyBattle();
    expect(playing.status).toBe(PLAYING);
    expect(starsOf(playing)).toBe(0);
  });

  it("the Chronometer lengthens the par time by 3 % a level", () => {
    const b = createBattle(makeLevel({ par: 3600 }), { ...EMPTY_LOADOUT, chrono: 5 }, 1);
    expect(b.stats.parTicks).toBe(4140);
  });

  it("charge fills from the passive and the Charge Spire speeds it up", () => {
    const b = emptyBattle(makeLevel(), { charge: 10, spire: 5 });
    b.charge = 0;
    run(b, 10);
    expect(b.charge).toBe(10 * Math.floor((50 * (100 + 80 + 15)) / 100));
    expect(b.charge).toBeLessThan(CHARGE_MAX);
  });
});

describe("results", () => {
  it("reports stars, ticks, survivors, score and campaign coins", () => {
    const level = makeLevel({ id: 10, towerHits: 1 });
    const b = emptyBattle(level);
    addGlim(b, 500, 262);
    addGlim(b, 520, 700);
    run(b, 1);
    expect(resultOf(b)).toEqual({
      won: true,
      stars: 3,
      ticks: 1,
      survivors: 1,
      integrity: 12,
      score: 1000 + 7199 + 5 + 3000 + 600,
      coins: 135,
    });
    expect(resultOf(b, 3).coins).toBe(36);
    expect(resultOf(b, 0, 5).coins).toBe(162);
    expect(resultOf(emptyBattle(makeLevel({ id: 0, towerHits: 1 }))).coins).toBe(0);
  });

  it("a lost or running battle scores nothing", () => {
    const b = emptyBattle();
    expect(resultOf(b)).toMatchObject({ won: false, stars: 0, score: 0, coins: 0, ticks: 0 });
    b.integrity = 0;
    b.status = LOST;
    b.endTick = 77;
    expect(resultOf(b)).toMatchObject({ won: false, ticks: 77, integrity: 0 });
  });
});
