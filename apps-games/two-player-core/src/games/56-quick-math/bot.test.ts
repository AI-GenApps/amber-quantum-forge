import { describe, expect, it } from "vitest";
import { createMathBot, MIN_REACTION_TICKS, PRODUCT_EXTRA_TICKS, SOLVERS } from "./bot";
import { answer, fresh, makeRng, wait } from "./helpers.testkit";
import { core } from "./index";
import { solve } from "./questions";
import type { MathState } from "./rules";

const LEVELS = [1, 2, 3] as const;

/** Runs the bot on one question; returns the step it answered on and its action (or null on a lapse). */
const answerStep = (state: MathState, level: 1 | 2 | 3, seed: number) => {
  const bot = createMathBot();
  const rng = makeRng(seed);
  let now = state;
  for (let i = 0; i < 480; i += 1) {
    const action = bot.pick(core.view(now, "p2"), rng, level);
    if (action !== null) return { tick: i, action };
    now = wait(now, 1);
  }
  return { tick: null, action: null };
};

describe("56 quick math: bot", () => {
  it("is exported on the core", () => {
    expect(core.bot).toBeDefined();
  });

  it.each(LEVELS)("level %s only submits answers the rules accept", (level) => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const state = fresh(seed);
      const { action } = answerStep(state, level, seed);
      if (action !== null) expect(core.isLegal(state, "p2", action)).toBe(true);
    }
  });

  it.each(LEVELS)("level %s never answers faster than the reaction floor", (level) => {
    for (let seed = 1; seed <= 80; seed += 1) {
      const { tick } = answerStep(fresh(seed), level, seed);
      if (tick !== null) expect(tick).toBeGreaterThanOrEqual(MIN_REACTION_TICKS);
    }
  });

  it.each([
    [1, 0.55, 0.85],
    [2, 0.75, 0.95],
    [3, 0.9, 1],
  ] as const)("level %s is right about as often as scripted", (level, low, high) => {
    let right = 0;
    let given = 0;
    for (let seed = 1; seed <= 400; seed += 1) {
      const state = fresh(seed);
      const { action } = answerStep(state, level, seed);
      if (action === null) continue;
      given += 1;
      if (action.answer === state.question.correct) right += 1;
    }
    expect(right / given).toBeGreaterThan(low);
    expect(right / given).toBeLessThan(high);
  });

  it("solves faster at higher levels", () => {
    const mean = (level: 1 | 2 | 3) => {
      let total = 0;
      let count = 0;
      for (let seed = 1; seed <= 100; seed += 1) {
        const { tick } = answerStep(fresh(seed), level, seed);
        if (tick !== null) {
          total += tick;
          count += 1;
        }
      }
      return total / count;
    };
    expect(mean(3)).toBeLessThan(mean(2));
    expect(mean(2)).toBeLessThan(mean(1));
    expect(mean(1)).toBeGreaterThan(SOLVERS[1].meanTicks - 25);
    expect(mean(3)).toBeLessThan(SOLVERS[3].meanTicks + 25);
  });

  it("lapses without answering at the easy level but never at the hard level", () => {
    let easyLapses = 0;
    let hardLapses = 0;
    for (let seed = 1; seed <= 400; seed += 1) {
      if (answerStep(fresh(seed), 1, seed).action === null) easyLapses += 1;
      if (answerStep(fresh(seed), 3, seed).action === null) hardLapses += 1;
    }
    expect(easyLapses).toBeGreaterThan(5);
    expect(easyLapses).toBeLessThan(60);
    expect(hardLapses).toBe(0);
  });

  it("takes about 0.4 s longer on a product question", () => {
    const deal = (op: "x" | "+", seed: number): MathState => {
      let state = fresh(seed);
      for (
        let n = 0;
        n < 40 && !(state.index >= 5 && (op === "x") === (state.question.op === "x"));
        n += 1
      ) {
        state = wait(state, 480 + 48, seed + n);
      }
      return state;
    };
    const mean = (op: "x" | "+") => {
      let total = 0;
      let count = 0;
      for (let seed = 1; seed <= 60; seed += 1) {
        const { tick } = answerStep(deal(op, seed), 3, seed);
        if (tick !== null) {
          total += tick;
          count += 1;
        }
      }
      return total / count;
    };
    expect(mean("x") - mean("+")).toBeGreaterThan(PRODUCT_EXTRA_TICKS - 8);
  });

  it("answers each question once, then waits for the next one", () => {
    const bot = createMathBot();
    const rng = makeRng(3);
    let state = fresh(3);
    let given = 0;
    for (let i = 0; i < 400; i += 1) {
      if (bot.pick(core.view(state, "p2"), rng, 3) !== null) given += 1;
      state = wait(state, 1);
    }
    expect(given).toBe(1);
    const closed = answer(fresh(3), "p1", { answer: 0 });
    expect(bot.pick(core.view(closed, "p2"), rng, 3)).toBeNull();
    const decided: MathState = { ...fresh(3), winner: "p1" };
    expect(bot.pick(core.view(decided, "p2"), rng, 3)).toBeNull();
  });

  it("starts fresh after reset, even on the same question number", () => {
    const bot = createMathBot();
    const rng = makeRng(4);
    let state = fresh(4);
    let first: unknown = null;
    for (let i = 0; i < 400 && first === null; i += 1) {
      first = bot.pick(core.view(state, "p2"), rng, 3);
      state = wait(state, 1);
    }
    expect(first).not.toBeNull();
    bot.reset?.();
    let second: unknown = null;
    state = fresh(4);
    for (let i = 0; i < 400 && second === null; i += 1) {
      second = bot.pick(core.view(state, "p2"), rng, 3);
      state = wait(state, 1);
    }
    expect(second).not.toBeNull();
  });

  it("reads only the public view: the answer comes from the expression and options", () => {
    const state = fresh(8);
    const view = core.view(state, "p2");
    expect(view.options.indexOf(solve(view.expression))).toBe(state.question.correct);
  });

  it("is deterministic for the same seed", () => {
    for (const level of LEVELS) {
      expect(answerStep(fresh(5), level, 5)).toEqual(answerStep(fresh(5), level, 5));
    }
  });
});
