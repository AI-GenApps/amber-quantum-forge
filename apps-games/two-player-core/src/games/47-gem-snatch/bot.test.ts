import { describe, expect, it } from "vitest";
import { createGemBot, GEM_BOT_LEVELS, TWITCH_DELAY_TICKS } from "./bot";
import { fresh, grab, makeRng, toCue, untilCue, wait } from "./helpers.testkit";
import { core } from "./index";
import type { GemState } from "./types";

const LEVELS = [1, 2, 3] as const;

/** Steps the bot takes to grab after the lid opens (null: it did not grab within 5 s). */
const reactionOf = (level: 1 | 2 | 3, seed: number): number | null => {
  const bot = createGemBot();
  const rng = makeRng(seed);
  let state: GemState = fresh(seed);
  for (let i = 0; i < 1000 && core.outcome(state) === null; i += 1) {
    const action = bot.pick(core.view(state, "p2"), rng, level);
    if (action !== null) {
      expect(core.isLegal(state, "p2", action)).toBe(true);
      state = grab(state, "p2");
      if (state.round.phase === "cued" || state.winner !== null)
        return state.tick - state.round.cueAt;
    }
    state = wait(state, 1, seed + i);
  }
  return null;
};

describe("47 gem snatch: bot", () => {
  it("is on the core and does nothing on a quiet closed lid", () => {
    expect(core.bot).toBeDefined();
    const bot = createGemBot();
    const state = { ...fresh(1), flickers: [] };
    for (let i = 0; i < 40; i += 1) {
      for (const level of LEVELS) {
        expect(bot.pick(core.view(wait(state, i), "p2"), makeRng(1), level)).toBeNull();
      }
    }
  });

  it.each(LEVELS)("level %s grabs after the lid opens and never early", (level) => {
    let total = 0;
    let grabs = 0;
    for (let seed = 1; seed <= 60; seed += 1) {
      const quiet = { ...fresh(seed), flickers: [] };
      const bot = createGemBot();
      const rng = makeRng(seed);
      let state: GemState = quiet;
      for (let i = 0; i < 700 && core.outcome(state) === null; i += 1) {
        const action = bot.pick(core.view(state, "p2"), rng, level);
        if (action !== null) {
          expect(state.round.phase === "cued" || state.tick >= state.round.cueAt).toBe(true);
          total += state.tick - state.round.cueAt;
          grabs += 1;
          state = grab(state, "p2");
        }
        state = wait(state, 1, seed + i);
      }
    }
    expect(grabs).toBeGreaterThan(55);
    const setting = GEM_BOT_LEVELS[level];
    const mean = total / grabs;
    expect(mean).toBeGreaterThan(setting.meanTicks - setting.spreadTicks);
    expect(mean).toBeLessThan(setting.meanTicks + setting.spreadTicks + 40);
  });

  it("is faster at higher levels and never below the 8-step floor", () => {
    const mean = (level: 1 | 2 | 3) => {
      const all = Array.from({ length: 40 }, (_, i) => reactionOf(level, i + 1)).filter(
        (r): r is number => r !== null && r >= 0,
      );
      expect(Math.min(...all)).toBeGreaterThanOrEqual(8);
      return all.reduce((a, b) => a + b, 0) / all.length;
    };
    const [easy, medium, hard] = [mean(1), mean(2), mean(3)];
    expect(easy).toBeGreaterThan(medium);
    expect(medium).toBeGreaterThan(hard);
  });

  it("twitches at a flicker only sometimes, and only a few steps in", () => {
    const seed =
      Array.from({ length: 80 }, (_, i) => i + 1).find((s) => fresh(s).flickers.length > 0) ?? 1;
    let twitches = 0;
    for (let trial = 1; trial <= 200; trial += 1) {
      const bot = createGemBot();
      const rng = makeRng(trial);
      let state = fresh(seed);
      const flicker = state.flickers[0] ?? 0;
      for (let i = 0; i < flicker + 30 - state.tick + i; i += 1) {
        if (state.tick > flicker + 30) break;
        const action = bot.pick(core.view(state, "p2"), rng, 1);
        if (action !== null) {
          twitches += 1;
          expect(state.tick).toBeGreaterThanOrEqual(flicker + TWITCH_DELAY_TICKS);
          expect(core.isLegal(state, "p2", action)).toBe(true);
          break;
        }
        state = wait(state, 1, i);
      }
    }
    expect(twitches).toBeGreaterThan(5);
    expect(twitches).toBeLessThan(40);
  });

  it("does not twitch on a hard run most of the time", () => {
    let twitches = 0;
    for (let trial = 1; trial <= 200; trial += 1) {
      const bot = createGemBot();
      const rng = makeRng(trial);
      let state = fresh(9);
      while (state.round.phase === "waiting" && state.tick < state.round.cueAt - 1) {
        if (bot.pick(core.view(state, "p2"), rng, 3) !== null) {
          twitches += 1;
          break;
        }
        state = wait(state, 1, trial);
      }
    }
    expect(twitches).toBeLessThan(10);
  });

  it("answers each lid opening once and starts a new wait after a void", () => {
    const bot = createGemBot();
    const rng = makeRng(2);
    let state: GemState = { ...fresh(5), flickers: [] };
    state = toCue(state);
    const picks: number[] = [];
    for (let i = 0; i < 320; i += 1) {
      if (bot.pick(core.view(state, "p2"), rng, 3) !== null) picks.push(state.arms);
      state = wait(state, 1, i);
      if (state.arms === 2) break;
    }
    expect(picks).toEqual([1]);
  });

  it("forgets everything on reset", () => {
    const bot = createGemBot();
    const rng = makeRng(2);
    const state = toCue({ ...fresh(5), flickers: [] });
    let first: unknown = null;
    let s = state;
    for (let i = 0; i < 100 && first === null; i += 1) {
      first = bot.pick(core.view(s, "p2"), rng, 3);
      s = wait(s, 1, i);
    }
    expect(first).not.toBeNull();
    bot.reset?.();
    expect(bot.pick(core.view(state, "p2"), makeRng(2), 3)).toBeNull();
  });

  it("is deterministic for the same seed", () => {
    for (const level of LEVELS) expect(reactionOf(level, 21)).toBe(reactionOf(level, 21));
    expect(untilCue(fresh(21))).toBe(untilCue(fresh(21)));
  });
});
