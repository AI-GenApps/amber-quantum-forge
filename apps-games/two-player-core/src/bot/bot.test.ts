import { describe, expect, it } from "vitest";
import type { Seat } from "../match/seats";
import { otherSeat } from "../match/seats";
import { createHeuristicBot } from "./heuristic";
import { alphaBeta, createMinimaxBot, type SearchModel } from "./minimax";
import {
  createReactorBot,
  DEFAULT_REACTION_LEVELS,
  MIN_REACTION_TICKS,
  sampleReactionTicks,
} from "./reactor";
import { BOT_LEVEL_NAMES, BOT_LEVELS, type BotLevel, isBotLevel } from "./types";

const { createRng } = await import("@web-games/kit");

describe("bot levels", () => {
  it("has three levels, easy to hard, each with a name", () => {
    expect(BOT_LEVELS).toEqual([1, 2, 3]);
    expect(BOT_LEVELS.map((l) => BOT_LEVEL_NAMES[l])).toEqual(["Easy", "Medium", "Hard"]);
    expect(isBotLevel(2)).toBe(true);
    expect(isBotLevel(4)).toBe(false);
  });
});

// ---- minimax on a tiny game: take 1 to 3 from a pile, the last one to take wins
interface Pile {
  left: number;
  turn: Seat;
  me: Seat;
}
const pileModel: SearchModel<Pile, number> = {
  seatOf: (v) => v.me,
  turnOf: (v) => v.turn,
  actions: (v) => [1, 2, 3].filter((n) => n <= v.left),
  play: (v, n) => ({ ...v, left: v.left - n, turn: otherSeat(v.turn) }),
  terminal: (v, seat) => (v.left === 0 ? (v.turn === seat ? -1 : 1) : null),
  // A pile that is a multiple of 4 loses for the seat to move: good for the bot when it is not.
  evaluate: (v, seat) => ((v.turn === seat) !== (v.left % 4 === 0) ? 0.5 : -0.5),
};

describe("minimax adapter", () => {
  it("scores wins and losses by exact search", () => {
    // 4 left, the opponent to move: every take loses for them (a multiple of 4 loses)
    expect(alphaBeta(pileModel, { left: 4, turn: "p2", me: "p1" }, 10, "p1")).toBe(1);
    expect(alphaBeta(pileModel, { left: 5, turn: "p2", me: "p1" }, 10, "p1")).toBe(-1);
  });

  it("plays the winning move at the hard level, every time", () => {
    const bot = createMinimaxBot(pileModel);
    for (let seed = 1; seed < 20; seed += 1) {
      const left = 5 + (seed % 3) * 4 + (seed % 3 === 0 ? 1 : 0); // never a multiple of 4
      const take = bot.pick({ left, turn: "p1", me: "p1" }, createRng(seed), 3);
      expect((left - take) % 4, `${left} left`).toBe(0);
    }
  });

  it("blunders more at lower levels", () => {
    const bot = createMinimaxBot(pileModel);
    const rate = (level: BotLevel): number => {
      const rng = createRng(11);
      let right = 0;
      for (let i = 0; i < 300; i += 1) {
        const take = bot.pick({ left: 9, turn: "p1", me: "p1" }, rng, level);
        if ((9 - take) % 4 === 0) right += 1;
      }
      return right / 300;
    };
    expect(rate(3)).toBe(1);
    expect(rate(2)).toBeGreaterThan(rate(1));
    expect(rate(1)).toBeLessThan(0.9);
  });

  it("is deterministic for a seed and fails fast with no legal action", () => {
    const bot = createMinimaxBot(pileModel);
    const view = { left: 7, turn: "p1", me: "p1" } as const;
    expect(bot.pick(view, createRng(5), 2)).toBe(bot.pick(view, createRng(5), 2));
    expect(() => bot.pick({ left: 0, turn: "p1", me: "p1" }, createRng(1), 3)).toThrow(
      "no legal action",
    );
  });

  it("respects the node budget by falling back to evaluation", () => {
    const bot = createMinimaxBot(pileModel, { maxNodes: 4 });
    const take = bot.pick({ left: 20, turn: "p1", me: "p1" }, createRng(1), 3);
    expect([1, 2, 3]).toContain(take);
  });
});

// ---- heuristic scorer: pick the largest number from a hand
const handModel = {
  candidates: (hand: readonly number[]) => hand,
  score: (_hand: readonly number[], card: number) => card,
};

describe("heuristic adapter", () => {
  const hand = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

  it("picks the best candidate more often at higher levels", () => {
    const bot = createHeuristicBot(handModel);
    const score = (level: BotLevel): number => {
      const rng = createRng(3);
      let total = 0;
      for (let i = 0; i < 400; i += 1) total += bot.pick(hand, rng, level);
      return total / 400;
    };
    expect(score(3)).toBeGreaterThan(9.7);
    expect(score(2)).toBeGreaterThan(score(1));
    expect(score(3)).toBeGreaterThan(score(2));
    expect(score(1)).toBeLessThan(9);
  });

  it("only returns candidates it was offered, and fails fast on none", () => {
    const bot = createHeuristicBot(handModel);
    expect(bot.pick([4], createRng(1), 1)).toBe(4);
    expect(() => bot.pick([], createRng(1), 1)).toThrow("no candidate");
  });
});

// ---- scripted reactor
interface Scene {
  tick: number;
  cue: string | null;
}
const makeReactor = () =>
  createReactorBot<Scene, "tap">({
    cue: (s) => s.cue,
    tick: (s) => s.tick,
    respond: () => "tap",
  });

/** Ticks between a cue appearing at tick 0 and the bot's reply. */
const reaction = (level: BotLevel, seed: number): number => {
  const bot = makeReactor();
  const rng = createRng(seed);
  for (let tick = 0; tick < 1000; tick += 1) {
    if (bot.pick({ tick, cue: "go" }, rng, level) === "tap") return tick;
  }
  return Number.POSITIVE_INFINITY;
};

describe("reactor adapter", () => {
  it("does nothing while there is no cue", () => {
    const bot = makeReactor();
    for (let tick = 0; tick < 50; tick += 1) {
      expect(bot.pick({ tick, cue: null }, createRng(1), 3)).toBeNull();
    }
  });

  it("answers a cue once, after a delay, and never earlier than the minimum", () => {
    const bot = makeReactor();
    const rng = createRng(2);
    const replies: number[] = [];
    for (let tick = 0; tick < 300; tick += 1) {
      if (bot.pick({ tick, cue: "go" }, rng, 3) === "tap") replies.push(tick);
    }
    expect(replies).toHaveLength(1);
    expect(replies[0]).toBeGreaterThanOrEqual(MIN_REACTION_TICKS);
  });

  it("answers each new cue, and reset forgets the old one", () => {
    const bot = makeReactor();
    const rng = createRng(4);
    let replies = 0;
    for (let tick = 0; tick < 600; tick += 1) {
      if (bot.pick({ tick, cue: tick < 300 ? "a" : "b" }, rng, 3) === "tap") replies += 1;
    }
    expect(replies).toBe(2);
    bot.reset?.();
    let again = 0;
    for (let tick = 600; tick < 900; tick += 1) {
      if (bot.pick({ tick, cue: "b" }, rng, 3) === "tap") again += 1;
    }
    expect(again).toBe(1);
  });

  it("reacts slower at lower levels", () => {
    const mean = (level: BotLevel): number => {
      let total = 0;
      for (let seed = 1; seed <= 60; seed += 1) total += reaction(level, seed);
      return total / 60;
    };
    const [easy, medium, hard] = [mean(1), mean(2), mean(3)];
    expect(easy).toBeGreaterThan(medium);
    expect(medium).toBeGreaterThan(hard);
    expect(hard).toBeLessThan(DEFAULT_REACTION_LEVELS[1].meanTicks);
  });

  it("samples reaction times around the mean within the spread", () => {
    const rng = createRng(9);
    const setting = DEFAULT_REACTION_LEVELS[2];
    let total = 0;
    for (let i = 0; i < 500; i += 1) {
      const t = sampleReactionTicks(setting, rng);
      expect(t).toBeGreaterThanOrEqual(setting.meanTicks - setting.spreadTicks);
      expect(t).toBeLessThanOrEqual(setting.meanTicks + setting.spreadTicks);
      total += t;
    }
    expect(Math.abs(total / 500 - setting.meanTicks)).toBeLessThan(2);
  });
});
