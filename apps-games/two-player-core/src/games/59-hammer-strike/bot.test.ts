import { describe, expect, it } from "vitest";
import { MIN_REACTION_TICKS } from "../../bot/reactor";
import { createHammerBot, HAMMER_BOT_LEVELS, ticksToCentre } from "./bot";
import { fresh, makeRng, pastBeat, tap, wait } from "./helpers.testkit";
import { core, hitScore } from "./index";
import type { HammerState } from "./types";

const LEVELS = [1, 2, 3] as const;

/** Plays one swing for the seat-2 bot; returns the hit and the step it tapped, or null if it never did. */
const swingOnce = (state: HammerState, level: 1 | 2 | 3, seed: number) => {
  const bot = createHammerBot();
  const rng = makeRng(seed);
  let s = state;
  const start = s.tick;
  for (let i = 0; i < 300 && s.hits.p2 === null; i += 1) {
    const action = bot.pick(core.view(s, "p2"), rng, level);
    if (action !== null) {
      expect(core.isLegal(s, "p2", action)).toBe(true);
      s = tap(s, "p2");
      return { hit: s.hits.p2 as number, at: s.tick - start };
    }
    s = wait(s, 1, seed + i);
  }
  return null;
};

const meanHit = (level: 1 | 2 | 3, swings: number): number => {
  let total = 0;
  for (let seed = 1; seed <= swings; seed += 1) {
    total += swingOnce(fresh(seed), level, seed)?.hit ?? 0;
  }
  return total / swings;
};

describe("59 hammer strike: bot", () => {
  it("is on the core, waits for the needle and never taps in the result beat", () => {
    expect(core.bot).toBeDefined();
    for (const level of LEVELS) {
      const bot = createHammerBot();
      const struck = tap(tap(fresh(), "p1"), "p2");
      expect(bot.pick(core.view(struck, "p2"), makeRng(1), level)).toBeNull();
      expect(bot.pick(core.view(fresh(), "p2"), makeRng(1), level)).toBeNull();
    }
  });

  it.each(LEVELS)("level %s taps once, legally, and not before the 8-step floor", (level) => {
    for (let seed = 1; seed <= 25; seed += 1) {
      const result = swingOnce(fresh(seed), level, seed);
      expect(result).not.toBeNull();
      expect(result?.at ?? 0).toBeGreaterThanOrEqual(MIN_REACTION_TICKS);
    }
  });

  it("stops closer to the line at higher levels", () => {
    const [easy, medium, hard] = [meanHit(1, 120), meanHit(2, 120), meanHit(3, 120)];
    expect(easy).toBeGreaterThan(55);
    expect(easy).toBeLessThan(medium);
    expect(medium).toBeLessThan(hard);
    expect(hard).toBeGreaterThan(88);
  });

  it("does not tap again after its tap, and plays the next swing", () => {
    const bot = createHammerBot();
    const rng = makeRng(2);
    let state = fresh(2);
    for (let swing = 1; swing <= 3; swing += 1) {
      let taps = 0;
      for (let i = 0; i < 400 && state.phase === "swinging"; i += 1) {
        const action = bot.pick(core.view(state, "p1"), rng, 3);
        if (action !== null) {
          taps += 1;
          state = tap(state, "p1");
        }
        if (state.hits.p2 === null && i === 200) state = tap(state, "p2");
        state = wait(state, 1, i);
      }
      expect(taps).toBe(1);
      state = pastBeat(state);
    }
  });

  it("starts fresh after reset and is deterministic for the same seed", () => {
    const bot = createHammerBot();
    const state = fresh(4);
    expect(bot.pick(core.view(state, "p2"), makeRng(1), 3)).toBeNull();
    bot.reset?.();
    expect(bot.pick(core.view(state, "p2"), makeRng(1), 3)).toBeNull();
    for (const level of LEVELS) {
      expect(swingOnce(fresh(8), level, 21)).toEqual(swingOnce(fresh(8), level, 21));
    }
  });

  it("predicts when the needle reaches the centre line", () => {
    expect(ticksToCentre(-30, 1, 90)).toBeCloseTo(20, 9);
    expect(ticksToCentre(30, -1, 150)).toBeCloseTo(12, 9);
    expect(ticksToCentre(30, 1, 150)).toBeCloseTo(36, 9);
    expect(ticksToCentre(-30, -1, 120)).toBeCloseTo(45, 9);
  });

  it("panics 0.3 s late on a panic swing and never on hard", () => {
    const tapAt = (panic: number) => {
      const bot = createHammerBot({
        1: { sdSeconds: 0, panic },
        2: { sdSeconds: 0, panic },
        3: { sdSeconds: 0, panic },
      });
      const rng = makeRng(9);
      let s = fresh(9);
      for (let i = 0; i < 300; i += 1) {
        if (bot.pick(core.view(s, "p2"), rng, 1) !== null) return i;
        s = wait(s, 1, i);
      }
      return -1;
    };
    expect(HAMMER_BOT_LEVELS[3].panic).toBe(0);
    expect(tapAt(1) - tapAt(0)).toBeGreaterThanOrEqual(17);
    expect(tapAt(1) - tapAt(0)).toBeLessThanOrEqual(19);
  });

  it("returns a hit score the rules recognise", () => {
    const result = swingOnce(fresh(6), 2, 6);
    expect(result?.hit).toBeGreaterThanOrEqual(0);
    expect(result?.hit).toBeLessThanOrEqual(100);
    expect(hitScore(0)).toBe(100);
  });
});
