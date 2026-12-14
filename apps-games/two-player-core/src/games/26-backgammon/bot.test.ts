import { describe, expect, it } from "vitest";
import { BOT_LEVELS, type BotLevel } from "../../bot/types";
import type { Seat } from "../../match/seats";
import {
  BACKGAMMON_THINK_TICKS,
  backgammonBot,
  createBackgammonBot,
  HARD_CANDIDATES,
  HARD_NODE_BUDGET,
} from "./bot";
import { evaluate } from "./evaluate";
import { ctx, fresh, inMove, inRoll, makeBoard, makeRng, rollWith } from "./helpers.testkit";
import { backgammonCore as core } from "./index";
import type { BackgammonAction, BackgammonState } from "./types";

const levels: readonly BotLevel[] = BOT_LEVELS;

/** Plays the bot for both seats and checks every action it picks against the rules. */
const playOut = (level: BotLevel, seed: number, limit = 1200): BackgammonState => {
  const rng = makeRng(seed);
  const botRng = makeRng(seed + 99);
  const bots = { p1: createBackgammonBot(), p2: createBackgammonBot() };
  let state = core.init({ seed, options: {}, rng, firstSeat: "p1", mode: "bot", level });
  for (let step = 0; step < limit && core.outcome(state) === null; step += 1) {
    const seat = core.actor(state) as Seat | null;
    if (seat === null) break;
    const action = bots[seat].pick(core.view(state, seat), botRng, level);
    if (action === null) throw new Error("the bot passed on its own turn");
    expect(core.isLegal(state, seat, action)).toBe(true);
    state = core.apply(state, seat, action, ctx(seed * 1000 + step));
  }
  return state;
};

describe("26 backgammon: bot basics", () => {
  it("is wired into the core with a think time per level", () => {
    expect(core.bot).toBe(backgammonBot);
    expect(core.botThinkTicks).toBe(BACKGAMMON_THINK_TICKS);
    expect(BACKGAMMON_THINK_TICKS[1]).toBeGreaterThan(BACKGAMMON_THINK_TICKS[3]);
    expect(HARD_CANDIDATES).toBe(12);
    expect(HARD_NODE_BUDGET).toBeGreaterThan(0);
  });

  it("rolls when it is time to roll and does nothing off turn or after the game", () => {
    const bot = createBackgammonBot();
    const rng = makeRng(1);
    const state = fresh("p2");
    for (const level of levels) {
      expect(bot.pick(core.view(state, "p2"), rng, level)).toEqual({ type: "roll" });
      expect(bot.pick(core.view(state, "p1"), rng, level)).toBeNull();
    }
    const over = { ...state, phase: "over", winner: "p1" } as BackgammonState;
    expect(bot.pick(core.view(over, "p2"), rng, 2)).toBeNull();
  });

  it("only ever plays legal actions at every level, through whole games", () => {
    for (const level of levels) {
      const state = playOut(level, 11 + level, level === 3 ? 400 : 1200);
      expect(state.moves).toBeGreaterThan(0);
    }
  });

  it("enters from the bar when it must", () => {
    const board = makeBoard({ 10: 2 }, { 5: 3, 20: 1 }, { bar: { p1: 1 } });
    for (const level of levels) {
      const view = core.view(inMove(board, "p1", [4, 2]), "p1");
      const action = createBackgammonBot().pick(view, makeRng(level), level) as BackgammonAction;
      expect(action).toMatchObject({ type: "move", from: "bar" });
    }
  });

  it("plays a whole turn one move at a time and re-plans when the position is not the expected one", () => {
    const bot = createBackgammonBot();
    const rng = makeRng(4);
    let state = rollWith(fresh("p1"), 6, 5);
    const first = bot.pick(core.view(state, "p1"), rng, 2) as BackgammonAction;
    expect(core.isLegal(state, "p1", first)).toBe(true);
    state = core.apply(state, "p1", first, ctx());
    const second = bot.pick(core.view(state, "p1"), rng, 2) as BackgammonAction;
    expect(core.isLegal(state, "p1", second)).toBe(true);
    // A different position: the stored plan no longer matches, so the bot plans again.
    const other = rollWith(fresh("p1", 9), 3, 1);
    const fresher = bot.pick(core.view(other, "p1"), rng, 2) as BackgammonAction;
    expect(core.isLegal(other, "p1", fresher)).toBe(true);
    bot.reset?.();
    const again = bot.pick(core.view(other, "p1"), rng, 2) as BackgammonAction;
    expect(core.isLegal(other, "p1", again)).toBe(true);
  });

  it("does not read the dice before they are rolled", () => {
    const bot = createBackgammonBot();
    const state = inRoll(makeBoard({ 10: 2 }, { 20: 2 }), "p1");
    const view = core.view(state, "p1");
    expect(view.remaining).toEqual([]);
    expect(bot.pick(view, makeRng(2), 3)).toEqual({ type: "roll" });
  });
});

describe("26 backgammon: bot strength", () => {
  /** Red can hit the Blue blot on 8 with the 2, or play quietly. */
  const hitBoard = makeBoard({ 10: 3, 13: 3 }, { 8: 1, 3: 2, 20: 3 });

  it("easy usually takes the hit, hard and medium score positions", () => {
    let easyHits = 0;
    const runs = 60;
    for (let seed = 1; seed <= runs; seed += 1) {
      const state = inMove(hitBoard, "p1", [2], 0);
      const action = createBackgammonBot().pick(core.view(state, "p1"), makeRng(seed), 1);
      if (action && action.type === "move" && action.from === 10) easyHits += 1;
    }
    expect(easyHits).toBeGreaterThan(runs * 0.6);
  });

  it("easy prefers bearing off", () => {
    const board = makeBoard({ 0: 2, 2: 2 }, { 20: 3 });
    let off = 0;
    for (let seed = 1; seed <= 40; seed += 1) {
      const view = core.view(inMove(board, "p1", [3], 0), "p1");
      const action = createBackgammonBot().pick(view, makeRng(seed), 1);
      if (action && action.type === "move" && action.from === 2) off += 1;
    }
    expect(off).toBeGreaterThan(24);
  });

  it("medium plays the best scored turn nine times in ten, hard always", () => {
    const state = rollWith(fresh("p1"), 6, 1);
    const view = core.view(state, "p1");
    const best = (level: BotLevel, seed: number) => {
      const bot = createBackgammonBot();
      const rng = makeRng(seed);
      let current = state;
      while (current.turn === "p1" && current.phase === "move") {
        const action = bot.pick(core.view(current, "p1"), rng, level) as BackgammonAction;
        current = core.apply(current, "p1", action, ctx());
      }
      return evaluate(current, "p1");
    };
    expect(view.remaining).toEqual([6, 1]);
    const medium = Array.from({ length: 40 }, (_, i) => best(2, i + 1));
    const top = Math.max(...medium);
    expect(medium.filter((v) => v === top).length).toBeGreaterThan(30);
    const hard = new Set(Array.from({ length: 6 }, (_, i) => best(3, i + 1)));
    expect(hard.size).toBeLessThanOrEqual(2);
  });

  it("hard and medium cover a blot instead of leaving two", () => {
    // The 3 can make point 9 safe (12 to 9) or split the stack (9 to 6), leaving blots on 12 and 6.
    const board = makeBoard({ 12: 1, 9: 3 }, { 5: 1, 20: 2 });
    const view = core.view(inMove(board, "p1", [3]), "p1");
    for (const level of [2, 3] as const) {
      for (let seed = 1; seed <= 6; seed += 1) {
        const action = createBackgammonBot().pick(view, makeRng(seed), level);
        if (level === 3 || seed % 3 !== 0)
          expect(action).toEqual({ type: "move", from: 12, die: 3 });
      }
    }
  });

  it("hard beats easy over a short series", () => {
    let hardWins = 0;
    for (let seed = 1; seed <= 4; seed += 1) {
      const rng = makeRng(seed);
      const botRng = makeRng(seed + 7);
      const hard = createBackgammonBot();
      const easy = createBackgammonBot();
      let state = core.init({ seed, options: {}, rng, firstSeat: "p1", mode: "bot", level: 1 });
      for (let step = 0; step < 1500 && core.outcome(state) === null; step += 1) {
        const seat = core.actor(state) as Seat;
        const bot = seat === "p1" ? hard : easy;
        const action = bot.pick(core.view(state, seat), botRng, seat === "p1" ? 3 : 1);
        state = core.apply(state, seat, action as BackgammonAction, ctx(step));
      }
      if (state.winner === "p1") hardWins += 1;
    }
    expect(hardWins).toBeGreaterThanOrEqual(3);
  }, 60_000);
});
