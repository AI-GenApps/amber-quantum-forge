import type { Rng } from "@web-games/kit";
import { describe, expect, it } from "vitest";
import { BOT_LEVELS, type BotLevel } from "../../bot/types";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import type { Seat } from "../../match/seats";
import { core as wobbleStackCore } from "../99-wobble-stack";
import { AWKWARD, STACK_LEVELS, turnsFor } from "./bot";
import { HOVER_MAX_X, HOVER_MIN_X } from "./constants";
import { HULL_IDS } from "./hulls";
import { createStackBot, core as critterStackCore } from "./index";
import { dropAndSettle, freshState, input, makeRng, step } from "./test-helpers";
import type { StackAction, StackState } from "./types";

/** Fifty matches are quick alone but slow on a loaded machine, so the limit is generous. */
const SIM_TIMEOUT = 300_000;

const core = critterStackCore;

/** Plays one round with a bot per seat; every action goes through `isLegal` first. */
const playRound = (
  seed: number,
  levels: Record<Seat, BotLevel>,
  limit = 60_000,
): { state: StackState; actions: number; illegal: number } => {
  const rng = makeRng(seed);
  const botRng = makeRng(seed + 1);
  const bots = { p1: createStackBot(), p2: createStackBot() };
  let state = freshState(seed);
  let actions = 0;
  let illegal = 0;
  for (let i = 0; i < limit && core.outcome(state) === null; i += 1) {
    for (const seat of ["p1", "p2"] as const) {
      const action = bots[seat].pick(core.view(state, seat), botRng, levels[seat]);
      if (action === null) continue;
      if (!core.isLegal(state, seat, action)) {
        illegal += 1;
        continue;
      }
      actions += 1;
      state = core.apply(state, seat, action, { rng });
    }
    state = core.step?.(state, { rng }) ?? state;
  }
  return { state, actions, illegal };
};

describe("19 Critter Stack bot levels", () => {
  it("only ever sends legal actions at all three levels", () => {
    for (const level of BOT_LEVELS) {
      for (const seed of [1, 2, 3, 4]) {
        const result = playRound(seed, { p1: level, p2: level });
        expect(result.illegal).toBe(0);
        expect(result.actions).toBeGreaterThan(0);
        expect(core.outcome(result.state)).not.toBeNull();
      }
    }
  });

  it("thinks longer at the easy level than at the hard level", () => {
    expect(STACK_LEVELS[1].thinkSteps).toBeGreaterThan(STACK_LEVELS[2].thinkSteps);
    expect(STACK_LEVELS[2].thinkSteps).toBeGreaterThan(STACK_LEVELS[3].thinkSteps);
    expect(STACK_LEVELS[1].thinkSteps).toBe(36);
    expect(STACK_LEVELS[3].thinkSteps).toBe(9);
    for (const level of BOT_LEVELS) {
      const bot = createStackBot();
      const state = freshState(5);
      const rng = makeRng(1);
      const view = core.view(state, "p1");
      let first = -1;
      let current = state;
      for (let tick = 0; tick < 100 && first < 0; tick += 1) {
        const action = bot.pick(core.view(current, "p1"), rng, level);
        if (action !== null) first = tick;
        current = step(current);
      }
      expect(view.tick).toBe(0);
      expect(first).toBe(STACK_LEVELS[level].thinkSteps);
    }
  });

  it("does nothing off its turn, during the settle and after the round", () => {
    const bot = createStackBot();
    const rng = makeRng(1);
    const state = step(freshState(1, "p1"), 100);
    expect(bot.pick(core.view(state, "p2"), rng, 3)).toBeNull();
    const settling = input(state, "p1", { type: "drop" });
    expect(bot.pick(core.view(settling, "p1"), rng, 3)).toBeNull();
    const done: StackState = { ...state, phase: "done", hover: null };
    expect(bot.pick(core.view(done, "p1"), rng, 3)).toBeNull();
  });

  it("turns first, then slides, then drops when the piece has arrived", () => {
    const bot = createStackBot();
    const rng = makeRng(7);
    let state = freshState(7, "p1");
    const kinds: string[] = [];
    for (let i = 0; i < 400 && state.phase === "turn"; i += 1) {
      const action = bot.pick(core.view(state, "p1"), rng, 3);
      if (action) {
        kinds.push(action.type);
        state = input(state, "p1", action);
      }
      state = step(state);
    }
    expect(kinds.at(-1)).toBe("drop");
    const firstSlide = kinds.indexOf("slide");
    expect(kinds.lastIndexOf("rotate")).toBeLessThan(firstSlide === -1 ? kinds.length : firstSlide);
    expect(state.phase).not.toBe("turn");
  });

  it("forgets its plan on reset and plans afresh for every piece", () => {
    const bot = createStackBot();
    const rng = makeRng(2);
    let state = freshState(2);
    const drive = (): StackAction | null => {
      let action: StackAction | null = null;
      for (let i = 0; i < 60 && action === null; i += 1) {
        action = bot.pick(core.view(state, state.active), rng, 2);
        if (action === null) state = step(state);
      }
      return action;
    };
    expect(drive()).not.toBeNull();
    bot.reset?.();
    expect(drive()).not.toBeNull();
    state = dropAndSettle(state);
    expect(state.phase).toBe("turn");
    expect(drive()).not.toBeNull();
  });

  it("aims inside the hover range even when it is careless", () => {
    const stub: Rng = Object.assign(Object.create(makeRng(3)) as Rng, {
      chance: () => true,
    });
    const bot = createStackBot();
    let state = freshState(3);
    let target = Number.NaN;
    for (let i = 0; i < 200 && state.phase === "turn"; i += 1) {
      const action = bot.pick(core.view(state, "p1"), stub, 1);
      if (action?.type === "slide") target = action.x;
      if (action) state = input(state, "p1", action);
      state = step(state);
    }
    expect(target).toBeGreaterThanOrEqual(HOVER_MIN_X);
    expect(target).toBeLessThanOrEqual(HOVER_MAX_X);
  });

  it("knows which hulls are awkward and how many turns each needs", () => {
    expect(AWKWARD.wedge).toBeGreaterThan(AWKWARD.cub);
    expect(AWKWARD.shell).toBeGreaterThan(AWKWARD.bun);
    expect(turnsFor("puff")).toEqual([0]);
    expect(turnsFor("wedge")).toHaveLength(8);
    expect(HULL_IDS.every((h) => turnsFor(h).length >= 1)).toBe(true);
  });

  it("beats the easy bot far more often than not, in either seat", () => {
    const wins = { hard: 0, easy: 0 };
    for (let seed = 1; seed <= 20; seed += 1) {
      const hardFirst = core.outcome(playRound(seed, { p1: 3, p2: 1 }).state)?.winner;
      const hardSecond = core.outcome(playRound(seed, { p1: 1, p2: 3 }).state)?.winner;
      if (hardFirst === "p1") wins.hard += 1;
      else wins.easy += 1;
      if (hardSecond === "p2") wins.hard += 1;
      else wins.easy += 1;
    }
    expect(wins.hard).toBeGreaterThan(wins.easy * 1.5);
  });

  it("lasts longer at hard than at easy before somebody falls", () => {
    const length = (level: BotLevel) =>
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].reduce(
        (sum, seed) => sum + playRound(seed, { p1: level, p2: level }).state.pieces.length,
        0,
      );
    expect(length(3)).toBeGreaterThan(length(1));
  });
});

describe("19 Critter Stack bot vs bot", () => {
  const pairings = [
    [1, 1],
    [2, 2],
    [3, 3],
    [1, 3],
  ] as const;
  it.each(pairings)(
    "plays 50 matches to the end with no exception, levels %i v %i",
    (p1, p2) => {
      const report = runBotMatches({
        core,
        makeRng,
        matches: 50,
        levels: { p1, p2 },
        seatOneBot: createStackBot(),
      });
      assertBotReport(report);
      expect(report.finished).toBe(50);
      expect(report.errors).toBe(0);
      expect(report.timeouts).toBe(0);
      expect(summariseReport(report)).toContain("50/50 finished");
    },
    SIM_TIMEOUT,
  );

  it("plays Wobble Stack's core to the end too (same engine, different deal)", () => {
    const report = runBotMatches({
      core: wobbleStackCore,
      makeRng,
      matches: 10,
      levels: { p1: 2, p2: 3 },
      seatOneBot: createStackBot(),
    });
    assertBotReport(report);
    expect(report.finished).toBe(10);
  });
});
