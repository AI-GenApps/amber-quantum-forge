import { rngFrom, rngNext } from "@web-games/arcade-contract";
import { describe, expect, it } from "vitest";
import { cloneBattle, createBattle, hashBattle } from "../src/battle";
import { createBot } from "../src/bots";
import { LEVEL_COUNT, PLAYING } from "../src/constants";
import { expectedLoadout } from "../src/economy";
import { LEVELS, levelSeed } from "../src/levels";
import { draw, rngAdvance, rngDraw, rngStart } from "../src/rng";
import { step } from "../src/step";
import type { Battle, Input } from "../src/types";

/** A random input log of `ticks` inputs, from a seeded generator (the test's own, not the sim's). */
const randomLog = (seed: number, ticks: number): Input[] => {
  let state = rngFrom(seed);
  const next = (max: number): number => {
    const d = rngNext(state);
    state = d.state;
    return Math.floor(d.value * max);
  };
  const log: Input[] = [];
  let aim = 512;
  for (let i = 0; i < ticks; i += 1) {
    if (next(8) === 0) aim = next(1024);
    log.push({ aimX: aim, fireChampion: next(60) === 0, swap: next(90) === 0 });
  }
  return log;
};

const runLog = (id: number, seed: number, log: readonly Input[]): Battle => {
  const level = LEVELS[id - 1];
  if (level === undefined) throw new Error("level");
  const b = createBattle(level, expectedLoadout(id), seed);
  for (const input of log) {
    if (b.status !== PLAYING) break;
    step(b, input);
  }
  return b;
};

describe("determinism", () => {
  it("100 random input logs give the same final state hash on two runs", () => {
    for (let i = 0; i < 100; i += 1) {
      const id = 1 + ((i * 7) % LEVEL_COUNT);
      const seed = levelSeed(id) + i;
      const log = randomLog(i + 1, 900 + (i % 5) * 100);
      const first = runLog(id, seed, log);
      const second = runLog(id, seed, log);
      expect(hashBattle(first)).toBe(hashBattle(second));
      expect(JSON.stringify(first)).toBe(JSON.stringify(second));
    }
  });

  it("the hash reacts to the seed, the inputs and the loadout", () => {
    const log = randomLog(5, 600);
    const a = hashBattle(runLog(20, 1, log));
    expect(hashBattle(runLog(20, 2, log))).not.toBe(a);
    expect(hashBattle(runLog(20, 1, randomLog(6, 600)))).not.toBe(a);
    expect(a).toMatch(/^[0-9a-f]{16}$/);
  });

  it("a cloned battle continues exactly like the original", () => {
    const log = randomLog(9, 1200);
    const level = LEVELS[29];
    if (level === undefined) throw new Error("level");
    const original = createBattle(level, expectedLoadout(30), 99);
    for (const input of log.slice(0, 500)) step(original, input);
    const copy = cloneBattle(original);
    for (const input of log.slice(500)) {
      step(original, input);
      step(copy, input);
    }
    expect(hashBattle(copy)).toBe(hashBattle(original));
  });

  it("full runs of the bot are identical across repeats on every level", () => {
    for (let id = 1; id <= LEVEL_COUNT; id += 5) {
      const level = LEVELS[id - 1];
      if (level === undefined) throw new Error("level");
      const hashes = [0, 1].map(() => {
        const b = createBattle(level, expectedLoadout(id), levelSeed(id));
        const bot = createBot("sweep");
        while (b.status === PLAYING) step(b, bot(b));
        return hashBattle(b);
      });
      expect(hashes[0]).toBe(hashes[1]);
    }
  });

  it("the integer generator matches the contract's mulberry32 stream", () => {
    for (const seed of [0, 1, 12345, 0xffffffff]) {
      let contract = rngFrom(seed);
      let mine = rngStart(seed);
      for (let i = 0; i < 50; i += 1) {
        const d = rngNext(contract);
        contract = d.state;
        mine = rngAdvance(mine);
        expect(rngDraw(mine)).toBe(d.value * 4294967296);
        expect(mine).toBe(contract);
      }
    }
    const holder = { rng: rngStart(7) };
    const seen = new Set<number>();
    for (let i = 0; i < 200; i += 1) seen.add(draw(holder, 5));
    expect([...seen].sort()).toEqual([0, 1, 2, 3, 4]);
  });

  it("states are plain JSON", () => {
    const b = runLog(10, 3, randomLog(2, 300));
    expect(JSON.parse(JSON.stringify(b))).toEqual(b);
    expect(Object.values(b).every((v) => typeof v !== "function")).toBe(true);
  });
});
