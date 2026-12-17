import { describe, expect, it } from "vitest";
import { BOT_LEVELS } from "../../bot/types";
import { findTrios, isTrio } from "./cards";
import {
  createTriBot,
  PICK_GAP_TICKS,
  TRI_BOT_LEVELS,
  type TriAction,
  type TriState,
} from "./index";
import { advance, core, ctx, fresh, makeRng, play } from "./test-helpers";

/** Runs the bot as seat 2 on an otherwise idle table for `ticks` steps, applying what it does. */
const runBot = (
  state: TriState,
  level: 1 | 2 | 3,
  seed: number,
  ticks: number,
): { state: TriState; actions: { at: number; action: TriAction }[] } => {
  const bot = createTriBot();
  const rng = makeRng(seed);
  const actions: { at: number; action: TriAction }[] = [];
  let current = state;
  for (let i = 0; i < ticks && current.winner === null; i += 1) {
    const action = bot.pick(core.view(current, "p2"), rng, level);
    if (action) {
      expect(core.isLegal(current, "p2", action)).toBe(true);
      actions.push({ at: current.tick, action });
      current = core.apply(current, "p2", action, ctx);
    }
    current = advance(current, 1);
  }
  return { state: current, actions };
};

describe("7 tri-match: bot", () => {
  it("only submits legal actions at all three levels", () => {
    for (const level of BOT_LEVELS) {
      for (let seed = 1; seed <= 12; seed += 1) {
        const { actions } = runBot(fresh(seed), level, seed, 3000);
        expect(actions.length).toBeGreaterThan(0);
      }
    }
  });

  it("presses claim, then taps three cards 21 steps apart", () => {
    const { actions } = runBot(fresh(3), 3, 3, 1500);
    const claimIndex = actions.findIndex((a) => a.action.type === "claim");
    expect(claimIndex).toBe(0);
    const picks = actions.slice(1, 4);
    expect(picks.map((p) => p.action.type)).toEqual(["pick", "pick", "pick"]);
    expect(picks[1]?.at).toBe((picks[0]?.at ?? 0) + PICK_GAP_TICKS);
    expect(picks[2]?.at).toBe((picks[1]?.at ?? 0) + PICK_GAP_TICKS);
  });

  it("is never faster than the reactor's 8-step floor", () => {
    for (const level of BOT_LEVELS) {
      for (let seed = 1; seed <= 30; seed += 1) {
        const { actions } = runBot(fresh(seed), level, seed, 3000);
        expect(actions[0]?.at ?? 99).toBeGreaterThanOrEqual(8);
      }
    }
  });

  it("claims faster at higher levels", () => {
    const meanFirst = (level: 1 | 2 | 3): number => {
      let total = 0;
      for (let seed = 1; seed <= 40; seed += 1) {
        total += runBot(fresh(seed), level, seed, 6000).actions[0]?.at ?? 6000;
      }
      return total / 40;
    };
    const [easy, medium, hard] = [meanFirst(1), meanFirst(2), meanFirst(3)];
    expect(easy).toBeGreaterThan(medium);
    expect(medium).toBeGreaterThan(hard);
  });

  it("finds a real trio most of the time, and more often at higher levels", () => {
    const hitRate = (level: 1 | 2 | 3): number => {
      let hits = 0;
      for (let seed = 1; seed <= 200; seed += 1) {
        const bot = createTriBot();
        const rng = makeRng(seed);
        let state = fresh(seed);
        while (state.lastResult === null) {
          const action = bot.pick(core.view(state, "p2"), rng, level);
          if (action) state = core.apply(state, "p2", action, ctx);
          state = advance(state, 1);
        }
        if (state.lastResult.ok) hits += 1;
      }
      return hits / 200;
    };
    const easy = hitRate(1);
    const hard = hitRate(3);
    expect(easy).toBeGreaterThan(0.75);
    expect(easy).toBeLessThan(0.95);
    expect(hard).toBeGreaterThan(0.93);
    expect(hard).toBeGreaterThan(easy);
  });

  it("makes a deliberate miss that is never a trio, with the table unchanged", () => {
    const wrongAlways = createTriBot({
      ...TRI_BOT_LEVELS,
      3: { ...TRI_BOT_LEVELS[3], meanTicks: 20, spreadTicks: 0, wrong: 1 },
    });
    const rng = makeRng(2);
    let state = fresh(2);
    for (let i = 0; i < 400 && state.lastResult === null; i += 1) {
      const action = wrongAlways.pick(core.view(state, "p2"), rng, 3);
      if (action) state = core.apply(state, "p2", action, ctx);
      state = advance(state, 1);
    }
    expect(state.lastResult?.ok).toBe(false);
    const [a, b, c] = state.lastResult?.cards ?? [];
    expect(isTrio(a as number, b as number, c as number)).toBe(false);
  });

  it("drops its plan when the rival claims first, and waits for the table to reopen", () => {
    const bot = createTriBot();
    const rng = makeRng(4);
    let state = fresh(4);
    // Let the bot start its search, then the rival claims.
    expect(bot.pick(core.view(state, "p2"), rng, 3)).toBeNull();
    state = play(state, "p1", { type: "claim" });
    expect(bot.pick(core.view(state, "p2"), rng, 3)).toBeNull();
    const trio = findTrios(state.table)[0] as readonly number[];
    state = play(state, "p1", ...trio.map((card): TriAction => ({ type: "pick", card })));
    expect(state.scores.p1).toBe(1);
    // A new puzzle: the bot reacts to it again.
    let acted = false;
    for (let i = 0; i < 2000 && !acted; i += 1) {
      const action = bot.pick(core.view(state, "p2"), rng, 3);
      if (action) {
        expect(action).toEqual({ type: "claim" });
        acted = true;
      }
      state = advance(state, 1);
    }
    expect(acted).toBe(true);
  });

  it("does nothing while the table is locked, over, or the round is decided", () => {
    const bot = createTriBot();
    const rng = makeRng(5);
    const state = fresh(5);
    const locked = { ...state, cooldown: 10 };
    expect(bot.pick(core.view(locked, "p2"), rng, 3)).toBeNull();
    expect(bot.pick(core.view({ ...state, over: true }, "p2"), rng, 3)).toBeNull();
    expect(bot.pick(core.view({ ...state, winner: "p1" }, "p2"), rng, 3)).toBeNull();
  });

  it("resets between rounds", () => {
    const bot = createTriBot();
    const rng = makeRng(6);
    const state = fresh(6);
    bot.pick(core.view(state, "p2"), rng, 3);
    bot.reset?.();
    expect(bot.pick(core.view(advance(state, 1), "p2"), rng, 3)).toBeNull();
  });

  it("can be distracted: the lapse adds three search times", () => {
    const lapsing = createTriBot({
      ...TRI_BOT_LEVELS,
      3: { meanTicks: 30, spreadTicks: 0, wrong: 0, lapse: 1 },
    });
    const rng = makeRng(8);
    let state = fresh(8);
    let first = -1;
    for (let i = 0; i < 2000 && first < 0; i += 1) {
      const action = lapsing.pick(core.view(state, "p2"), rng, 3);
      if (action) first = state.tick;
      state = advance(state, 1);
    }
    const shrink = Math.sqrt(Math.max(1, findTrios(fresh(8).table).length));
    expect(first).toBeGreaterThanOrEqual(Math.round((30 * 4) / shrink) - 2);
  });
});
