import { describe, expect, it } from "vitest";
import { CADENCES, createSumoBot, JITTER } from "./bot";
import { fresh, makeRng, tap, wait } from "./helpers.testkit";
import { core } from "./index";
import type { SumoState } from "./rules";

const LEVELS = [1, 2, 3] as const;

/** Plays one seat's bot alone for `steps` steps; returns the steps it tapped on. */
const tapSteps = (level: 1 | 2 | 3, seed: number, steps: number): number[] => {
  const bot = createSumoBot();
  const rng = makeRng(seed);
  let state: SumoState = fresh(seed);
  const taps: number[] = [];
  for (let i = 0; i < steps && core.outcome(state) === null; i += 1) {
    const action = bot.pick(core.view(state, "p2"), rng, level);
    if (action !== null) {
      expect(core.isLegal(state, "p2", action)).toBe(true);
      taps.push(state.tick);
      // keep the ring on the centre mark so the bout never ends and the cadence can be measured
      state = { ...tap(state, "p2"), position: 0 };
    }
    state = { ...wait(state, 1), position: 0 };
  }
  return taps;
};

describe("72 sumo tap: bot", () => {
  it("is exported on the core and never taps at step 0 (before the bout opens)", () => {
    expect(core.bot).toBeDefined();
    for (const level of LEVELS) {
      expect(createSumoBot().pick(core.view(fresh(), "p2"), makeRng(1), level)).toBeNull();
    }
  });

  it.each(LEVELS)("level %s only submits taps the rules accept", (level) => {
    expect(tapSteps(level, 3, 1200).length).toBeGreaterThan(0);
  });

  it.each([
    [1, 3, 6],
    [2, 5, 8],
    [3, 7, 10],
  ] as const)("level %s taps at about the scripted cadence (%s to %s taps a second)", (level, low, high) => {
    let total = 0;
    let seconds = 0;
    for (let seed = 1; seed <= 6; seed += 1) {
      const taps = tapSteps(level, seed, 60 * 40);
      const span = (taps[taps.length - 1] ?? 0) - (taps[0] ?? 0);
      total += taps.length - 1;
      seconds += span / 60;
    }
    const rate = total / seconds;
    expect(rate).toBeGreaterThan(low);
    expect(rate).toBeLessThan(high);
    expect(rate).toBeLessThan(30);
  });

  it("is faster at higher levels", () => {
    const count = (level: 1 | 2 | 3) => tapSteps(level, 11, 600).length;
    expect(count(1)).toBeLessThan(count(2));
    expect(count(2)).toBeLessThan(count(3));
  });

  it("keeps every gap within the jitter of the interval (hard has no pauses)", () => {
    const taps = tapSteps(3, 9, 600);
    const interval = 60 / CADENCES[3].tapsPerSecond;
    for (let i = 1; i < taps.length; i += 1) {
      const gap = (taps[i] ?? 0) - (taps[i - 1] ?? 0);
      expect(gap).toBeGreaterThanOrEqual(Math.floor(interval * (1 - JITTER)));
      expect(gap).toBeLessThanOrEqual(Math.ceil(interval * (1 + JITTER)));
    }
  });

  it("lapses now and then at the easy level and dips briefly at medium", () => {
    const longest = (level: 1 | 2, seconds: number) => {
      const taps = tapSteps(level, 4, 60 * seconds);
      return Math.max(...taps.slice(1).map((tick, i) => tick - (taps[i] ?? 0)));
    };
    const easyInterval = 60 / CADENCES[1].tapsPerSecond;
    const mediumInterval = 60 / CADENCES[2].tapsPerSecond;
    expect(longest(1, 9)).toBeGreaterThanOrEqual(
      CADENCES[1].pauseMin + easyInterval * (1 - JITTER),
    );
    expect(longest(2, 20)).toBeGreaterThan(mediumInterval * (1 + JITTER));
  });

  it("does nothing when the cap says wait, and after the bout is decided", () => {
    const bot = createSumoBot();
    const rng = makeRng(2);
    let state = fresh();
    while (bot.pick(core.view(state, "p2"), rng, 3) === null) state = wait(state, 1);
    const tapped = tap(state, "p2");
    expect(core.view(tapped, "p2").ready).toBe(false);
    expect(bot.pick({ ...core.view(tapped, "p2"), tick: 10_000 }, rng, 3)).toBeNull();
    const won: SumoState = { ...tapped, winner: "p2" };
    expect(bot.pick(core.view(won, "p2"), rng, 3)).toBeNull();
  });

  it("starts a new schedule after reset", () => {
    const bot = createSumoBot();
    expect(bot.pick({ ...core.view(fresh(), "p2"), tick: 500 }, makeRng(2), 3)).toBeNull();
    bot.reset?.();
    expect(bot.pick(core.view(fresh(), "p2"), makeRng(2), 3)).toBeNull();
  });

  it("is deterministic for the same seed", () => {
    for (const level of LEVELS) expect(tapSteps(level, 21, 600)).toEqual(tapSteps(level, 21, 600));
  });
});
