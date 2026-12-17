import { describe, expect, it } from "vitest";
import { BOT_LEVELS, type BotLevel } from "../../bot/types";
import type { Seat } from "../../match/seats";
import { context, dish, fresh, makeRng, table } from "./helpers.testkit";
import {
  chooseTarget,
  core,
  createSushiBot,
  MISS_LOCKOUT_TICKS,
  SUSHI_BOT_LEVELS,
  type SushiBotLevel,
  type SushiState,
} from "./index";

interface Tap {
  readonly at: number;
  readonly dish: number | null;
  readonly kind: string;
}

/** The bot plays `seat` alone on a seeded table for `steps` steps; every action must be legal. */
const play = (
  bot: ReturnType<typeof createSushiBot>,
  level: BotLevel,
  seed: number,
  steps: number,
  seat: Seat = "p2",
  start: SushiState = fresh(seed),
): { taps: Tap[]; end: SushiState } => {
  let state = start;
  const rng = makeRng(seed * 7 + level);
  const world = makeRng(seed);
  const taps: Tap[] = [];
  bot.reset?.();
  for (let i = 0; i < steps && core.outcome(state) === null; i += 1) {
    const action = bot.pick(core.view(state, seat), rng, level);
    if (action) {
      expect(core.isLegal(state, seat, action)).toBe(true);
      const eaten = state.dishes.find((d) => d.id === action.dish);
      taps.push({ at: state.tick, dish: action.dish, kind: eaten?.kind ?? "none" });
      state = core.apply(state, seat, action, context);
    }
    state = core.step?.(state, { rng: world }) ?? state;
  }
  return { taps, end: state };
};

const mean = (values: readonly number[]): number =>
  values.reduce((a, b) => a + b, 0) / values.length;

describe("42 sushi snatch: choosing a dish", () => {
  const state: SushiState = table([
    dish(1, "slice", "p1"),
    dish(2, "decoy", "p1"),
    dish(3, "rice", "p1"),
    dish(4, "rice", "p1"),
    dish(5, "rice", "p2"),
  ]);
  const view = (seat: Seat) => core.view({ ...state, rotation: 0 }, seat);

  it("never targets a decoy or a dish in the rival half", () => {
    for (const level of BOT_LEVELS) {
      expect(chooseTarget(view("p1"), level)?.kind).not.toBe("decoy");
      expect(chooseTarget(view("p1"), level)?.mine).toBe(true);
    }
    expect(chooseTarget(core.view(table([dish(1, "decoy", "p1")]), "p1"), 3)).toBeNull();
    expect(chooseTarget(core.view(table([dish(1, "slice", "p2")]), "p1"), 2)).toBeNull();
  });

  it("easy takes a rice ball with an even id, else the lowest id", () => {
    expect(chooseTarget(view("p1"), 1)?.id).toBe(4);
    const noEven = table([dish(1, "slice", "p1"), dish(3, "rice", "p1")]);
    expect(chooseTarget(core.view(noEven, "p1"), 1)?.id).toBe(1);
  });

  it("medium and hard take a rice ball first, then the dish closest to leaving", () => {
    expect(chooseTarget(view("p1"), 2)?.kind).toBe("rice");
    expect(chooseTarget(view("p1"), 3)?.kind).toBe("rice");
    const slices = table([
      { id: 1, kind: "slice", slot: 1, age: 0 },
      { id: 2, kind: "slice", slot: 4, age: 0 },
    ]);
    // slot 4 is at 120 degrees: it leaves the half first
    expect(chooseTarget(core.view(slices, "p1"), 3)?.id).toBe(2);
  });
});

describe("42 sushi snatch: bot behaviour", () => {
  it("only submits legal taps at every level, from either seat", () => {
    for (const level of BOT_LEVELS) {
      for (const seat of ["p1", "p2"] as const) {
        const bot = createSushiBot();
        for (let seed = 1; seed <= 12; seed += 1) {
          expect(play(bot, level, seed, 2400, seat).taps.length).toBeGreaterThan(0);
        }
      }
    }
  });

  it("never leaves its half to tap and never taps while locked out or on empty ring", () => {
    for (const level of BOT_LEVELS) {
      const bot = createSushiBot();
      for (let seed = 1; seed <= 10; seed += 1) {
        const { taps } = play(bot, level, seed, 2400);
        for (const tap of taps) {
          expect(tap.dish).not.toBeNull();
          expect(tap.kind).not.toBe("none");
        }
      }
    }
  });

  it("waits at least the reaction floor after a dish shows up in its half", () => {
    for (const level of BOT_LEVELS) {
      const bot = createSushiBot();
      for (let seed = 1; seed <= 40; seed += 1) {
        const start = table([dish(1, "slice", "p2")]);
        const first = play(bot, level, seed, 150, "p2", start).taps[0];
        if (first) expect(first.at).toBeGreaterThanOrEqual(8);
      }
    }
  });

  it("reacts faster at higher levels, near each level's mean", () => {
    const reaction = (level: BotLevel): number => {
      const bot = createSushiBot();
      const times: number[] = [];
      for (let seed = 1; seed <= 300; seed += 1) {
        const start = table([dish(1, "slice", "p2")]);
        const first = play(bot, level, seed, 150, "p2", start).taps[0];
        if (first) times.push(first.at);
      }
      return mean(times);
    };
    const [easy, medium, hard] = [reaction(1), reaction(2), reaction(3)] as const;
    expect(easy).toBeGreaterThan(medium);
    expect(medium).toBeGreaterThan(hard);
    // The lapse adds two reaction times now and then, so measured means sit a little above the table
    for (const [level, measured] of [
      [1, easy],
      [2, medium],
      [3, hard],
    ] as const) {
      const row = SUSHI_BOT_LEVELS[level];
      expect(measured).toBeGreaterThan(row.meanTicks - 4);
      expect(measured).toBeLessThan(row.meanTicks + row.lapse * row.meanTicks * 2 + 6);
    }
  });

  it("reaches 15 points sooner at higher levels when it has the table to itself", () => {
    const finishTime = (level: BotLevel): number => {
      const bot = createSushiBot();
      const times: number[] = [];
      for (let seed = 1; seed <= 12; seed += 1) {
        const { end } = play(bot, level, seed, 20_000, "p2");
        expect(core.outcome(end)).toEqual({ winner: "p2" });
        times.push(end.tick);
      }
      return mean(times);
    };
    expect(finishTime(3)).toBeLessThan(finishTime(1));
  });

  it("taps a decoy now and then at easy, almost never at hard", () => {
    const decoys = (level: BotLevel): number => {
      const bot = createSushiBot();
      let count = 0;
      for (let seed = 1; seed <= 40; seed += 1) {
        count += play(bot, level, seed, 2400).taps.filter((t) => t.kind === "decoy").length;
      }
      return count;
    };
    expect(decoys(1)).toBeGreaterThan(0);
    expect(decoys(1)).toBeGreaterThan(decoys(3));
  });

  it("always taps a decoy when the chance is one, and only when one is in its half", () => {
    const all: SushiBotLevel = { meanTicks: 12, spreadTicks: 2, lapse: 0, decoy: 1 };
    const bot = createSushiBot({ 1: all, 2: all, 3: all });
    const both = table([dish(1, "slice", "p2"), dish(2, "decoy", "p2")]);
    expect(play(bot, 2, 1, 80, "p2", both).taps[0]?.kind).toBe("decoy");
    const none = table([dish(1, "slice", "p2")]);
    expect(play(bot, 2, 1, 80, "p2", none).taps[0]?.kind).toBe("slice");
  });

  it("does nothing while locked out, then answers after the lockout", () => {
    const bot = createSushiBot();
    const start: SushiState = {
      ...table([dish(1, "slice", "p2")]),
      locks: { p1: 0, p2: MISS_LOCKOUT_TICKS },
    };
    const first = play(bot, 3, 3, 150, "p2", start).taps[0];
    expect(first?.at).toBeGreaterThanOrEqual(MISS_LOCKOUT_TICKS + 8);
  });

  it("stays quiet with nothing to eat", () => {
    const bot = createSushiBot();
    const rng = makeRng(1);
    const empty = core.view(table([]), "p2");
    for (let i = 0; i < 100; i += 1) expect(bot.pick({ ...empty, tick: i }, rng, 3)).toBeNull();
    const rival = core.view(table([dish(1, "slice", "p1")]), "p2");
    expect(bot.pick(rival, rng, 3)).toBeNull();
  });

  it("answers a cue once and starts fresh after reset", () => {
    const bot = createSushiBot();
    const first = play(bot, 3, 5, 200, "p2", table([dish(1, "slice", "p2")]));
    expect(first.taps).toHaveLength(1);
    const again = play(bot, 3, 5, 200, "p2", table([dish(1, "slice", "p2")]));
    expect(again.taps).toEqual(first.taps);
  });

  it("reads only the public view, so a seed gives the same taps", () => {
    for (const level of BOT_LEVELS) {
      const run = () => play(createSushiBot(), level, 12, 1500).taps;
      expect(run()).toEqual(run());
    }
  });
});
