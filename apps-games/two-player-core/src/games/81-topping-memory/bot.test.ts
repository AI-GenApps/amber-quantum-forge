import { describe, expect, it } from "vitest";
import { BOT_LEVELS } from "../../bot/types";
import { createMatchRunner } from "../../match/runner";
import { building, fresh, makeRng, run } from "./helpers.testkit";
import {
  BOT_START_TICKS,
  core,
  createToppingBot,
  TOPPING_BOT_LEVELS,
  type ToppingAction,
  type ToppingState,
  type ToppingView,
} from "./index";

type Level = 1 | 2 | 3;

interface Played {
  readonly actions: { tick: number; action: ToppingAction }[];
  readonly final: ToppingState;
}

/** Steps one round with a seat 2 bot acting through `core.apply`, as the runner does. */
const playBot = (round: number, level: Level, seed: number, bot = createToppingBot()): Played => {
  const rng = makeRng(seed ^ 0x77);
  let state = fresh(round, seed);
  const actions: Played["actions"] = [];
  bot.reset?.();
  for (let i = 0; i < 4000 && state.phase !== "over"; i += 1) {
    const action = bot.pick(core.view(state, "p2"), rng, level);
    if (action) {
      expect(core.isLegal(state, "p2", action)).toBe(true);
      state = core.apply(state, "p2", action, { rng });
      actions.push({ tick: state.tick, action });
    }
    if (state.phase !== "over") state = core.step?.(state, { rng }) ?? state;
  }
  return { actions, final: state };
};

describe("81 topping memory: bot legality", () => {
  it.each(BOT_LEVELS)("level %s only submits legal actions and always rings", (level) => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const { actions, final } = playBot((seed % 5) + 1, level, seed);
      expect(actions.at(-1)?.action).toEqual({ type: "bell" });
      expect(actions.filter((a) => a.action.type === "bell")).toHaveLength(1);
      expect(final.bells.p2).not.toBeNull();
      expect(final.pizza.p2).toHaveLength(final.k);
    }
  });

  it("never undoes, at any level", () => {
    for (const level of BOT_LEVELS) {
      for (let seed = 1; seed <= 20; seed += 1) {
        const kinds = playBot(3, level, seed).actions.map((a) => a.action.type);
        expect(kinds).not.toContain("undo");
        expect(kinds.filter((k) => k === "place")).toHaveLength(4);
      }
    }
  });

  it("does nothing before the build phase and after the round", () => {
    const bot = createToppingBot();
    const rng = makeRng(1);
    let state = fresh(1);
    for (let i = 0; i < state.buildAt; i += 1) {
      expect(bot.pick(core.view(state, "p2"), rng, 3)).toBeNull();
      state = run(state, 1);
    }
    const over = run(building(1), 3000);
    expect(bot.pick(core.view(over, "p2"), rng, 3)).toBeNull();
  });
});

describe("81 topping memory: bot timing", () => {
  it.each(
    BOT_LEVELS,
  )("level %s waits 0.8 s plus its gap, taps at its pace, then rings", (level) => {
    const setting = TOPPING_BOT_LEVELS[level];
    const { actions, final } = playBot(1, level, 5);
    const open = final.buildAt;
    const ticks = actions.map((a) => a.tick - open);
    expect(ticks[0]).toBe(BOT_START_TICKS + setting.gapTicks);
    expect(ticks[1]).toBe(BOT_START_TICKS + 2 * setting.gapTicks);
    expect(ticks[2]).toBe(BOT_START_TICKS + 3 * setting.gapTicks);
    expect(ticks[3]).toBe(BOT_START_TICKS + 3 * setting.gapTicks + setting.bellTicks);
  });

  it("has the planned levels: recall 0.70, 0.88, 0.97; gaps 0.6, 0.45, 0.3 s; bells 1.2, 0.9, 0.6 s", () => {
    expect(TOPPING_BOT_LEVELS[1]).toEqual({ remember: 0.7, gapTicks: 36, bellTicks: 72 });
    expect(TOPPING_BOT_LEVELS[2]).toEqual({ remember: 0.88, gapTicks: 27, bellTicks: 54 });
    expect(TOPPING_BOT_LEVELS[3]).toEqual({ remember: 0.97, gapTicks: 18, bellTicks: 36 });
    expect(BOT_START_TICKS).toBe(48);
  });
});

describe("81 topping memory: bot memory", () => {
  const recall = (level: Level, rounds: number): number => {
    let right = 0;
    let spots = 0;
    for (let seed = 1; seed <= rounds; seed += 1) {
      const { final } = playBot(3, level, seed);
      final.pattern.forEach((topping, i) => {
        spots += 1;
        if (final.pizza.p2[i] === topping) right += 1;
      });
    }
    return right / spots;
  };

  it("remembers more spots at each level", () => {
    const easy = recall(1, 300);
    const medium = recall(2, 300);
    const hard = recall(3, 300);
    // a forgotten spot still matches one time in six: recall + (1 - recall) / 6
    expect(easy).toBeGreaterThan(0.65);
    expect(easy).toBeLessThan(0.8);
    expect(medium).toBeGreaterThan(0.85);
    expect(medium).toBeLessThan(0.96);
    expect(hard).toBeGreaterThan(0.95);
    expect(medium).toBeGreaterThan(easy);
    expect(hard).toBeGreaterThan(medium);
  });

  it("builds from the demo it watched and ignores how many toppings the rival has placed", () => {
    const outcomeFor = (rivalPlaced: number) => {
      const bot = createToppingBot();
      const rng = makeRng(9);
      let state = fresh(1, 6);
      const placed: number[] = [];
      for (let i = 0; i < 900 && state.phase !== "over"; i += 1) {
        const view: ToppingView = { ...core.view(state, "p2"), rivalPlaced };
        const action = bot.pick(view, rng, 3);
        if (action) {
          if (action.type === "place") placed.push(action.topping);
          state = core.apply(state, "p2", action, { rng });
        }
        state = core.step?.(state, { rng }) ?? state;
      }
      return { placed, pattern: state.pattern };
    };
    const calm = outcomeFor(0);
    expect(outcomeFor(3)).toEqual(calm);
    expect(calm.placed).toHaveLength(3);
    // a hard bot that watched the demo copies it (a rare memory slip aside)
    expect(calm.placed.filter((t, i) => t === calm.pattern[i]).length).toBeGreaterThanOrEqual(2);
  });

  it("starts afresh each round, and notices a new round even without a reset", () => {
    const bot = createToppingBot();
    const a = playBot(1, 3, 11, bot);
    const b = playBot(1, 3, 12, bot);
    expect(a.final.pattern).not.toEqual(b.final.pattern);
    expect(b.final.pizza.p2.length).toBe(3);
    const c = createToppingBot();
    const rng = makeRng(4);
    let state = fresh(1, 21);
    for (let i = 0; i < 400 && state.phase !== "over"; i += 1) {
      const action = c.pick(core.view(state, "p2"), rng, 3);
      if (action) state = core.apply(state, "p2", action, { rng });
      state = core.step?.(state, { rng }) ?? state;
    }
    // a second round on the same bot instance, no reset call
    state = fresh(1, 22);
    let rung = false;
    for (let i = 0; i < 400 && state.phase !== "over"; i += 1) {
      const action = c.pick(core.view(state, "p2"), rng, 3);
      if (action) {
        rung ||= action.type === "bell";
        state = core.apply(state, "p2", action, { rng });
      }
      state = core.step?.(state, { rng }) ?? state;
    }
    expect(rung).toBe(true);
    expect(state.pizza.p2).toHaveLength(3);
  });

  it("wins most rounds against a bot of a lower level when both are scripted", () => {
    let hardWins = 0;
    for (let seed = 1; seed <= 100; seed += 1) {
      let state = fresh(3, seed);
      const rng = makeRng(seed);
      const hard = createToppingBot();
      const easy = createToppingBot();
      for (let i = 0; i < 4000 && state.phase !== "over"; i += 1) {
        const h = hard.pick(core.view(state, "p1"), rng, 3);
        if (h && core.isLegal(state, "p1", h)) state = core.apply(state, "p1", h, { rng });
        const e = easy.pick(core.view(state, "p2"), rng, 1);
        if (e && state.phase !== "over" && core.isLegal(state, "p2", e)) {
          state = core.apply(state, "p2", e, { rng });
        }
        if (state.phase !== "over") state = core.step?.(state, { rng }) ?? state;
      }
      if (state.winner === "p1") hardWins += 1;
    }
    expect(hardWins).toBeGreaterThan(55);
  });
});

describe("81 topping memory: a match through the runner", () => {
  it("plays a whole match against the bot at each level with the runner's own steps", () => {
    for (const level of BOT_LEVELS) {
      const runner = createMatchRunner({ core, seed: 30 + level, mode: "bot", level, makeRng });
      runner.begin();
      let guard = 0;
      while (runner.state().match.phase !== "match-end" && guard < 200_000) {
        runner.tick();
        guard += 1;
      }
      const { match } = runner.state();
      expect(match.phase).toBe("match-end");
      expect(match.round).toBeLessThanOrEqual(5);
      expect(runner.log().every((entry) => entry.bot)).toBe(true);
    }
  });
});
