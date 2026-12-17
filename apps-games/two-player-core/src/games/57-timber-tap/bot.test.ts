import { describe, expect, it } from "vitest";
import { createTimberBot, LEVELS } from "./bot";
import { chop, fresh, makeRng, wait } from "./helpers.testkit";
import { core } from "./index";
import { CHOP_GAP, STUN_STEPS, type TimberState } from "./types";

const ALL = [1, 2, 3] as const;

/** Plays one bot alone on seat 2's tree; returns the step of each chop and the final state. */
const solo = (level: 1 | 2 | 3, seed: number, steps = 3600) => {
  const bot = createTimberBot();
  const rng = makeRng(seed);
  let state: TimberState = fresh(seed);
  const chops: number[] = [];
  for (let i = 0; i < steps && core.outcome(state) === null; i += 1) {
    const action = bot.pick(core.view(state, "p2"), rng, level);
    if (action !== null) {
      expect(core.isLegal(state, "p2", action)).toBe(true);
      chops.push(state.tick);
      state = core.apply(state, "p2", action, { rng });
    }
    state = wait(state, 1);
  }
  return { chops, state };
};

describe("57 timber tap: bot", () => {
  it("is on the core and does not chop at step 0", () => {
    expect(core.bot).toBeDefined();
    for (const level of ALL) {
      expect(createTimberBot().pick(core.view(fresh(), "p2"), makeRng(1), level)).toBeNull();
    }
  });

  it.each(ALL)("level %s only sends chops the rules accept and fells its tree", (level) => {
    const { state } = solo(level, 3);
    expect(state.winner).toBe("p2");
    expect(state.chopped.p2).toBe(25);
  });

  it.each([
    [1, 2.5, 6],
    [2, 5, 8.5],
    [3, 6.5, 11],
  ] as const)("level %s chops at about the scripted rate (%s to %s a second)", (level, low, high) => {
    let total = 0;
    let seconds = 0;
    for (let seed = 1; seed <= 8; seed += 1) {
      const { chops } = solo(level, seed);
      total += chops.length - 1;
      seconds += ((chops.at(-1) ?? 0) - (chops[0] ?? 0)) / 60;
    }
    const rate = total / seconds;
    expect(rate).toBeGreaterThan(low);
    expect(rate).toBeLessThan(high);
    expect(rate).toBeLessThanOrEqual(15);
  });

  it("is faster at higher levels and never beats the 4-step cap", () => {
    const time = (level: 1 | 2 | 3) => {
      let sum = 0;
      for (let seed = 1; seed <= 10; seed += 1) sum += solo(level, seed).state.tick;
      return sum;
    };
    expect(time(3)).toBeLessThan(time(2));
    expect(time(2)).toBeLessThan(time(1));
    for (const level of ALL) {
      const { chops } = solo(level, 4);
      for (let i = 1; i < chops.length; i += 1) {
        expect((chops[i] ?? 0) - (chops[i - 1] ?? 0)).toBeGreaterThanOrEqual(CHOP_GAP);
      }
    }
  });

  it("hits a branch now and then at the easy level and almost never at hard", () => {
    const hits = (level: 1 | 2 | 3) => {
      let sum = 0;
      for (let seed = 1; seed <= 40; seed += 1) sum += solo(level, seed).state.hits.p2;
      return sum;
    };
    const easy = hits(1);
    expect(easy).toBeGreaterThan(10);
    expect(hits(2)).toBeLessThan(easy);
    expect(hits(3)).toBeLessThan(hits(2) + 1);
  });

  it("pauses now and then at the easy level only", () => {
    const longest = (level: 1 | 2 | 3) => {
      const { chops } = solo(level, 12);
      return Math.max(...chops.slice(1).map((tick, i) => tick - (chops[i] ?? 0)));
    };
    expect(longest(1)).toBeGreaterThanOrEqual(LEVELS[1].pauseTicks);
    expect(LEVELS[2].pauseEvery).toBe(0);
    expect(LEVELS[3].pauseEvery).toBe(0);
  });

  it("waits out a stun and picks up again afterwards", () => {
    const bot = createTimberBot();
    const rng = makeRng(2);
    let state = fresh();
    state = {
      ...state,
      trees: { ...state.trees, p2: ["none", "left", ...state.trees.p2.slice(2)] },
    };
    state = chop(state, "p2", "left");
    expect(core.view(state, "p2").stun).toBe(STUN_STEPS);
    for (let i = 0; i < STUN_STEPS; i += 1) {
      expect(bot.pick(core.view(state, "p2"), rng, 3)).toBeNull();
      state = wait(state, 1);
    }
    let picked = null;
    for (let i = 0; i < 40 && picked === null; i += 1) {
      state = wait(state, 1);
      picked = bot.pick(core.view(state, "p2"), rng, 3);
    }
    expect(picked).not.toBeNull();
  });

  it("holds a chop back until its reaction time to a branch has passed", () => {
    const bot = createTimberBot();
    const rng = makeRng(5);
    let state = fresh();
    state = {
      ...state,
      trees: { ...state.trees, p2: ["none", "left", "none", ...state.trees.p2.slice(3)] },
    };
    let first = -1;
    for (let i = 0; i < 200 && first < 0; i += 1) {
      if (bot.pick(core.view(state, "p2"), rng, 3) !== null) first = state.tick;
      state = wait(state, 1);
    }
    expect(first).toBeGreaterThanOrEqual(LEVELS[3].reaction);
  });

  it("does nothing after the round is decided and starts over after reset", () => {
    const bot = createTimberBot();
    const rng = makeRng(2);
    const won: TimberState = { ...fresh(), winner: "p1" };
    expect(bot.pick(core.view(won, "p2"), rng, 3)).toBeNull();
    const late = { ...core.view(fresh(), "p2"), tick: 500 };
    expect(bot.pick(late, rng, 3)).toBeNull();
    bot.reset?.();
    expect(bot.pick(core.view(fresh(), "p2"), rng, 3)).toBeNull();
  });

  it("is deterministic for the same seed", () => {
    for (const level of ALL) expect(solo(level, 21).chops).toEqual(solo(level, 21).chops);
  });
});
