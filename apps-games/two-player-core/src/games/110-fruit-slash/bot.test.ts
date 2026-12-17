import { describe, expect, it } from "vitest";
import { createSlashBot, SLASH_BOT_LEVELS } from "./bot";
import { DECOY, FRUIT, fresh, makeRng, showing, slash, wait } from "./helpers.testkit";
import { core } from "./index";
import type { SlashState } from "./types";

const LEVELS = [1, 2, 3] as const;

interface Tap {
  readonly tick: number;
  readonly icon: string | undefined;
  readonly age: number;
}

/** Runs one bot alone for `steps` steps. Slices are not scored, so the stream never ends. */
const play = (level: 1 | 2 | 3, seed: number, steps: number): Tap[] => {
  const bot = createSlashBot();
  const rng = makeRng(seed);
  let state: SlashState = fresh(seed);
  const taps: Tap[] = [];
  for (let i = 0; i < steps; i += 1) {
    const action = bot.pick(core.view(state, "p2"), rng, level);
    if (action !== null) {
      expect(core.isLegal(state, "p2", action)).toBe(true);
      taps.push({ tick: state.tick, icon: state.icon?.kind, age: state.age });
      state = { ...slash(state, "p2"), scores: { p1: 0, p2: 0 }, winner: null };
    }
    state = wait(state, 1, seed * 7919 + i);
  }
  return taps;
};

describe("110 fruit slash: bot", () => {
  it("is on the core and does nothing in a gap", () => {
    expect(core.bot).toBeDefined();
    for (const level of LEVELS) {
      expect(createSlashBot().pick(core.view(fresh(), "p2"), makeRng(1), level)).toBeNull();
    }
  });

  it.each(LEVELS)("level %s only taps while an icon shows, never in a gap or a beat", (level) => {
    const taps = play(level, 3, 60 * 120);
    expect(taps.length).toBeGreaterThan(8);
    expect(taps.every((t) => t.icon !== undefined)).toBe(true);
  });

  it("slices fruits and rarely takes a decoy for one, less often at higher levels", () => {
    const tally = (level: 1 | 2 | 3) => {
      let fruit = 0;
      let decoy = 0;
      for (let seed = 1; seed <= 6; seed += 1) {
        for (const t of play(level, seed, 60 * 200)) {
          if (t.icon === "fruit") fruit += 1;
          else decoy += 1;
        }
      }
      return { fruit, decoy };
    };
    const [easy, medium, hard] = [tally(1), tally(2), tally(3)];
    expect(easy.decoy).toBeGreaterThan(0);
    expect(easy.fruit).toBeGreaterThan(easy.decoy * 3);
    expect(hard.decoy).toBeLessThanOrEqual(easy.decoy);
    expect(medium.fruit).toBeGreaterThan(0);
    expect(hard.fruit).toBeGreaterThanOrEqual(easy.fruit * 0.9);
  });

  it("reacts after its level's reaction time and never inside the 8-step floor", () => {
    for (const level of LEVELS) {
      const ages = play(level, 5, 60 * 200)
        .filter((t) => t.icon === "fruit")
        .map((t) => t.age);
      const setting = SLASH_BOT_LEVELS[level];
      expect(Math.min(...ages)).toBeGreaterThanOrEqual(8);
      const mean = ages.reduce((a, b) => a + b, 0) / ages.length;
      expect(mean).toBeGreaterThan(setting.meanTicks - setting.spreadTicks);
      expect(mean).toBeLessThan(setting.meanTicks + setting.spreadTicks + 12);
    }
  });

  it("answers one icon once and stays quiet while locked out", () => {
    const bot = createSlashBot();
    const rng = makeRng(2);
    let state: SlashState = showing(FRUIT, 0);
    let answers = 0;
    for (let i = 0; i < 70; i += 1) {
      if (bot.pick(core.view(state, "p2"), rng, 3) !== null) answers += 1;
      state = { ...state, tick: state.tick + 1, age: state.age + 1 };
    }
    expect(answers).toBeLessThanOrEqual(1);
    const locked = { ...showing(FRUIT, 40), locks: { p1: 0, p2: 20 } };
    expect(createSlashBot().pick(core.view(locked, "p2"), makeRng(1), 3)).toBeNull();
  });

  it("mistakes a decoy for a fruit at most once per icon", () => {
    let mistakes = 0;
    for (let trial = 1; trial <= 300; trial += 1) {
      const bot = createSlashBot();
      const rng = makeRng(trial);
      let state: SlashState = showing(DECOY, 0);
      let taps = 0;
      for (let i = 0; i < 70; i += 1) {
        if (bot.pick(core.view(state, "p2"), rng, 1) !== null) taps += 1;
        state = { ...state, tick: state.tick + 1, age: state.age + 1 };
      }
      expect(taps).toBeLessThanOrEqual(1);
      mistakes += taps;
    }
    expect(mistakes).toBeGreaterThan(5);
    expect(mistakes).toBeLessThan(80);
  });

  it("forgets everything on reset", () => {
    const bot = createSlashBot();
    const rng = makeRng(3);
    let state: SlashState = showing(FRUIT, 0);
    let first: unknown = null;
    for (let i = 0; i < 70 && first === null; i += 1) {
      first = bot.pick(core.view(state, "p2"), rng, 3);
      state = { ...state, tick: state.tick + 1, age: state.age + 1 };
    }
    expect(first).not.toBeNull();
    bot.reset?.();
    expect(bot.pick(core.view(showing(FRUIT, 0), "p2"), makeRng(3), 3)).toBeNull();
  });

  it("is deterministic for the same seed", () => {
    for (const level of LEVELS) expect(play(level, 21, 1800)).toEqual(play(level, 21, 1800));
  });
});
