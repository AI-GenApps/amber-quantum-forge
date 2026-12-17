import { describe, expect, it } from "vitest";
import { BOT_LEVELS, type Bot, type BotLevel } from "../../bot/types";
import { assertBotReport, runBotMatches, runLevelMatrix } from "../../harness";
import {
  counterOf,
  createRpsBot,
  createRpsCore,
  PICK_TICKS,
  type Pick,
  RPS_BOT_LEVELS,
  type RpsAction,
  type RpsState,
  type RpsView,
} from "./index";

const { createRng } = await import("@web-games/kit");

const core = createRpsCore();
const ctx = { rng: createRng(1) };
const freshState = (): RpsState =>
  core.init({ seed: 1, options: {}, rng: createRng(1), firstSeat: "p1", mode: "bot", level: 2 });

interface Played {
  /** Step at which the bot locked, or null if it never did. */
  readonly lockedAt: number | null;
  readonly pick: Pick | null;
  readonly state: RpsState;
}

/**
 * Plays one throw as seat 2 against a rival that locks `rival` at step 5, stepping through the
 * reveal so the bot sees it. Every action the bot returns must be legal.
 */
const playThrow = (
  bot: Bot<RpsView, RpsAction | null>,
  rival: Pick,
  rng: ReturnType<typeof createRng>,
  level: BotLevel,
  start: RpsState = freshState(),
): Played => {
  let state = start;
  let lockedAt: number | null = null;
  let pick: Pick | null = null;
  for (
    let i = 0;
    i < 400 && state.phase !== "done" && !(i > 0 && state.phase === "pick" && state.tick === 0);
    i += 1
  ) {
    if (state.phase === "pick" && state.tick === 5 && state.picks.p1 === null) {
      state = core.apply(state, "p1", { pick: rival }, ctx);
    }
    const action = bot.pick(core.view(state, "p2"), rng, level);
    if (action) {
      expect(core.isLegal(state, "p2", action)).toBe(true);
      lockedAt = state.tick;
      pick = action.pick;
      state = core.apply(state, "p2", action, ctx);
    }
    state = core.step?.(state, ctx) ?? state;
  }
  return { lockedAt, pick, state };
};

describe("37 rock paper scissors: bot", () => {
  it("only submits legal actions at every level, over many throws", () => {
    for (const level of BOT_LEVELS) {
      const bot = createRpsBot();
      const rng = createRng(level);
      for (let n = 0; n < 60; n += 1) {
        bot.reset?.();
        playThrow(bot, "scissors", rng, level);
      }
    }
  });

  it("locks inside its level's time range and never twice in one throw", () => {
    for (const level of BOT_LEVELS) {
      const setting = RPS_BOT_LEVELS[level];
      const bot = createRpsBot();
      const rng = createRng(40 + level);
      for (let n = 0; n < 80; n += 1) {
        bot.reset?.();
        const { lockedAt } = playThrow(bot, "rock", rng, level);
        if (lockedAt !== null) {
          expect(lockedAt).toBeGreaterThanOrEqual(setting.lockFrom);
          expect(lockedAt).toBeLessThanOrEqual(PICK_TICKS - 1);
        }
      }
    }
  });

  it("answers faster at higher levels", () => {
    const meanLock = (level: BotLevel): number => {
      const bot = createRpsBot();
      const rng = createRng(77);
      const times: number[] = [];
      for (let n = 0; n < 120; n += 1) {
        bot.reset?.();
        const { lockedAt } = playThrow(bot, "rock", rng, level);
        if (lockedAt !== null) times.push(lockedAt);
      }
      return times.reduce((a, b) => a + b, 0) / times.length;
    };
    const [easy, medium, hard] = [meanLock(1), meanLock(2), meanLock(3)] as const;
    expect(easy).toBeGreaterThan(medium);
    expect(medium).toBeGreaterThan(hard);
  });

  it("hard never misses the span; easy sometimes does", () => {
    const misses = (level: BotLevel): number => {
      const bot = createRpsBot();
      const rng = createRng(5);
      let count = 0;
      for (let n = 0; n < 200; n += 1) {
        bot.reset?.();
        if (playThrow(bot, "rock", rng, level).lockedAt === null) count += 1;
      }
      return count;
    };
    expect(misses(3)).toBe(0);
    expect(misses(1)).toBeGreaterThan(0);
  });

  it("easy plays all three choices about evenly", () => {
    const bot = createRpsBot({
      ...RPS_BOT_LEVELS,
      1: { ...RPS_BOT_LEVELS[1], miss: 0, lockTo: 100 },
    });
    const rng = createRng(9);
    const counts: Record<Pick, number> = { rock: 0, paper: 0, scissors: 0 };
    for (let n = 0; n < 300; n += 1) {
      bot.reset?.();
      const { pick } = playThrow(bot, "rock", rng, 1);
      if (pick) counts[pick] += 1;
    }
    for (const count of Object.values(counts)) expect(count).toBeGreaterThan(60);
  });

  it("reads only public history: the rival's lock never changes its choice", () => {
    const run = (rivalFirst: boolean) => {
      const bot = createRpsBot();
      const rng = createRng(31);
      const picks: (Pick | null)[] = [];
      for (let n = 0; n < 20; n += 1) {
        bot.reset?.();
        let state = freshState();
        if (rivalFirst) state = core.apply(state, "p1", { pick: "paper" }, ctx);
        picks.push(playThrow(bot, "paper", rng, 3, state).pick);
      }
      return picks;
    };
    expect(run(true)).toEqual(run(false));
  });

  it("medium counters the rival's previous choice about 40% of the time over random", () => {
    const bot = createRpsBot();
    const rng = createRng(2);
    let beatLast = 0;
    const throws = 400;
    playThrow(bot, "rock", rng, 2);
    for (let n = 0; n < throws; n += 1) {
      bot.reset?.();
      const { pick } = playThrow(bot, "rock", rng, 2);
      if (pick === counterOf("rock")) beatLast += 1;
    }
    // 40% read plus a third of the other 60% is about 60% paper; random alone would be 33%.
    expect(beatLast / throws).toBeGreaterThan(0.5);
    expect(beatLast / throws).toBeLessThan(0.75);
  });

  it("hard learns a rival who always plays the same choice, but keeps some randomness", () => {
    const bot = createRpsBot();
    const rng = createRng(3);
    let wins = 0;
    const throws = 300;
    for (let n = 0; n < throws; n += 1) {
      bot.reset?.();
      if (playThrow(bot, "scissors", rng, 3).pick === counterOf("scissors")) wins += 1;
    }
    expect(wins / throws).toBeGreaterThan(0.6);
    expect(wins / throws).toBeLessThan(0.9);
  });

  it("hard learns what follows each choice of a rival who alternates", () => {
    const bot = createRpsBot();
    const rng = createRng(4);
    let wins = 0;
    const throws = 300;
    for (let n = 0; n < throws; n += 1) {
      bot.reset?.();
      const rival: Pick = n % 2 === 0 ? "rock" : "paper";
      if (playThrow(bot, rival, rng, 3).pick === counterOf(rival)) wins += 1;
    }
    expect(wins / throws).toBeGreaterThan(0.55);
  });

  it("falls back to its overall habit when it has never seen what follows a choice", () => {
    const rng = createRng(6);
    let counters = 0;
    const trials = 120;
    for (let n = 0; n < trials; n += 1) {
      const bot = createRpsBot();
      // Rock, rock, paper: paper has never been followed by anything, rock is the overall habit.
      for (const rival of ["rock", "rock", "paper"] as const) {
        bot.reset?.();
        playThrow(bot, rival, rng, 3);
      }
      bot.reset?.();
      if (playThrow(bot, "rock", rng, 3).pick === counterOf("rock")) counters += 1;
    }
    expect(counters / trials).toBeGreaterThan(0.55);
  });

  it("starts a round with no lock and no memory of a half-played throw", () => {
    const bot = createRpsBot();
    const rng = createRng(8);
    const view = core.view(freshState(), "p2");
    expect(bot.pick(view, rng, 3)).toBeNull();
    bot.reset?.();
    expect(bot.pick(view, rng, 3)).toBeNull();
  });
});

describe("37 rock paper scissors: bot vs bot", () => {
  it("50 matches finish with no error at the default levels", () => {
    const report = assertBotReport(
      runBotMatches({
        core: createRpsCore(),
        seatOneBot: createRpsBot(),
        makeRng: createRng,
        matches: 50,
        seed: 100,
      }),
      { minActionsPerSeat: 50 },
    );
    expect(report.finished).toBe(50);
    expect(report.errors).toBe(0);
    expect(report.timeouts).toBe(0);
  });

  it("every level pairing finishes, and hard beats easy over many matches", () => {
    const cells = runLevelMatrix(
      {
        core: createRpsCore(),
        seatOneBot: createRpsBot(),
        makeRng: createRng,
        matches: 40,
        seed: 700,
      },
      [
        [1, 1],
        [3, 3],
        [3, 1],
        [1, 3],
      ],
    );
    for (const cell of cells) expect(assertBotReport(cell.report).finished).toBe(40);
    const hardFirst = cells.find((c) => c.p1 === 3 && c.p2 === 1);
    const hardSecond = cells.find((c) => c.p1 === 1 && c.p2 === 3);
    // Speed only matters when the other seat misses the span, so the edge is small; just not backwards.
    expect(hardFirst?.report.wins.p1 ?? 0).toBeGreaterThanOrEqual(hardFirst?.report.wins.p2 ?? 0);
    expect(hardSecond?.report.wins.p2 ?? 0).toBeGreaterThanOrEqual(hardSecond?.report.wins.p1 ?? 0);
  });
});
