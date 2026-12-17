import { describe, expect, it } from "vitest";
import { BOT_LEVELS, type BotLevel } from "../../bot/types";
import { assertBotReport, runBotMatches, runLevelMatrix } from "../../harness";
import { isNoneCard } from "./bot";
import {
  correctIndex,
  createSnapBot,
  createSnapCore,
  DROP_TICKS,
  LOCKOUT_TICKS,
  REVEAL_TICKS,
  SEARCH_COST_TICKS,
  SNAP_BOT_LEVELS,
  type SnapBotLevel,
  type SnapState,
  TRAY_SIZE,
} from "./index";

const { createRng } = await import("@web-games/kit");

const core = createSnapCore();
const ctx = { rng: createRng(1) };
const deal = (seed: number): SnapState =>
  core.init({ seed, options: {}, rng: createRng(seed), firstSeat: "p1", mode: "bot", level: 2 });

interface Tap {
  readonly at: number;
  readonly index: number;
  readonly correct: boolean;
}

/**
 * Lets `bot` (seat 2) face one card for `ticks` steps with nobody else playing, applying its taps
 * to the state like the runner does. Every tap must be legal.
 */
const faceCard = (
  bot: ReturnType<typeof createSnapBot>,
  level: BotLevel,
  seed: number,
  ticks = DROP_TICKS - 1,
): Tap[] => {
  let state = deal(seed);
  const rng = createRng(seed * 31 + level);
  const taps: Tap[] = [];
  bot.reset?.();
  for (let i = 0; i < ticks && state.phase !== "won"; i += 1) {
    const action = bot.pick(core.view(state, "p2"), rng, level);
    if (action) {
      expect(core.isLegal(state, "p2", action)).toBe(true);
      taps.push({
        at: state.age,
        index: action.tap,
        correct: action.tap === correctIndex(state.card, state.tray),
      });
      state = core.apply(state, "p2", action, ctx);
    }
    state = core.step?.(state, ctx) ?? state;
  }
  return taps;
};

const mean = (values: readonly number[]): number =>
  values.reduce((a, b) => a + b, 0) / values.length;

describe("4 shape snap: bot", () => {
  it("only taps legal items at every level, never during the fade", () => {
    for (const level of BOT_LEVELS) {
      const bot = createSnapBot();
      for (let seed = 1; seed <= 60; seed += 1) {
        for (const tap of faceCard(bot, level, seed)) {
          expect(tap.at).toBeGreaterThanOrEqual(REVEAL_TICKS);
          expect(tap.index).toBeGreaterThanOrEqual(0);
          expect(tap.index).toBeLessThan(TRAY_SIZE);
        }
      }
    }
  });

  it("taps the correct item most of the time, and more often at higher levels", () => {
    const accuracy = (level: BotLevel): number => {
      const bot = createSnapBot();
      const first: boolean[] = [];
      for (let seed = 1; seed <= 400; seed += 1) {
        const tap = faceCard(bot, level, seed, 300)[0];
        if (tap) first.push(tap.correct);
      }
      return first.filter(Boolean).length / first.length;
    };
    const [easy, medium, hard] = [accuracy(1), accuracy(2), accuracy(3)] as const;
    expect(hard).toBeGreaterThan(0.95);
    expect(medium).toBeGreaterThan(0.9);
    expect(easy).toBeGreaterThan(0.8);
    expect(easy).toBeLessThan(0.97);
    expect(hard).toBeGreaterThanOrEqual(easy);
  });

  it("answers faster at higher levels, near each level's mean", () => {
    const meanAnswer = (level: BotLevel): number => {
      const bot = createSnapBot();
      const times: number[] = [];
      for (let seed = 1; seed <= 300; seed += 1) {
        const tap = faceCard(bot, level, seed, 300)[0];
        if (tap) times.push(tap.at);
      }
      return mean(times);
    };
    const [easy, medium, hard] = [meanAnswer(1), meanAnswer(2), meanAnswer(3)] as const;
    expect(easy).toBeGreaterThan(medium);
    expect(medium).toBeGreaterThan(hard);
    for (const [level, measured] of [
      [1, easy],
      [2, medium],
      [3, hard],
    ] as const) {
      // The reaction clock starts when the card opens (step 24); a none card adds the search cost.
      const expected = REVEAL_TICKS + SNAP_BOT_LEVELS[level].meanTicks + SEARCH_COST_TICKS * 0.4;
      expect(Math.abs(measured - expected)).toBeLessThan(10);
    }
  });

  it("takes longer on a card with no matching item", () => {
    const bot = createSnapBot();
    const matchTimes: number[] = [];
    const noneTimes: number[] = [];
    for (let seed = 1; seed <= 600; seed += 1) {
      const tap = faceCard(bot, 3, seed, 300)[0];
      if (!tap) continue;
      (isNoneCard(core.view(deal(seed), "p2")) ? noneTimes : matchTimes).push(tap.at);
    }
    expect(noneTimes.length).toBeGreaterThan(100);
    expect(mean(noneTimes) - mean(matchTimes)).toBeGreaterThan(SEARCH_COST_TICKS / 2);
  });

  it("hard never gives up on a card; easy sometimes does", () => {
    const silent = (level: BotLevel): number => {
      const bot = createSnapBot();
      let count = 0;
      for (let seed = 1; seed <= 400; seed += 1) {
        if (faceCard(bot, level, seed, 300).length === 0) count += 1;
      }
      return count;
    };
    expect(silent(3)).toBe(0);
    expect(silent(1)).toBeGreaterThan(0);
  });

  it("taps once per cue: only a wrong tap is ever followed by another", () => {
    const bot = createSnapBot();
    for (let seed = 1; seed <= 80; seed += 1) {
      const taps = faceCard(bot, 2, seed, 300);
      expect(taps.slice(0, -1).every((t) => !t.correct)).toBe(true);
    }
  });

  it("tries again after a wrong tap once the lockout ends", () => {
    const clumsy: typeof SNAP_BOT_LEVELS = {
      1: { ...SNAP_BOT_LEVELS[1], wrong: 1, lapse: 0 },
      2: { ...SNAP_BOT_LEVELS[2], wrong: 1, lapse: 0 },
      3: { ...SNAP_BOT_LEVELS[3], wrong: 1, lapse: 0 },
    };
    const taps = faceCard(createSnapBot(clumsy), 3, 4);
    expect(taps.length).toBeGreaterThanOrEqual(3);
    expect(taps.every((t) => !t.correct)).toBe(true);
    for (let i = 1; i < taps.length; i += 1) {
      expect((taps[i] as Tap).at - (taps[i - 1] as Tap).at).toBeGreaterThan(LOCKOUT_TICKS);
    }
  });

  it("never answers when it always lapses", () => {
    const asleep: SnapBotLevel = { meanTicks: 20, spreadTicks: 5, wrong: 0, lapse: 1 };
    expect(faceCard(createSnapBot({ 1: asleep, 2: asleep, 3: asleep }), 2, 3)).toEqual([]);
  });

  it("reads only the public view, so it is deterministic for a seed", () => {
    for (const level of BOT_LEVELS) {
      const run = () => faceCard(createSnapBot(), level, 12);
      expect(run()).toEqual(run());
    }
  });
});

describe("4 shape snap: bot vs bot", () => {
  it("50 matches finish with no error at the default levels", () => {
    const report = assertBotReport(
      runBotMatches({
        core: createSnapCore(),
        seatOneBot: createSnapBot(),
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

  it("every level pairing finishes, and the faster bot wins more", () => {
    const cells = runLevelMatrix(
      {
        core: createSnapCore(),
        seatOneBot: createSnapBot(),
        makeRng: createRng,
        matches: 30,
        seed: 900,
      },
      [
        [1, 1],
        [3, 3],
        [3, 1],
        [1, 3],
      ],
    );
    for (const cell of cells) expect(assertBotReport(cell.report).finished).toBe(30);
    const hardFirst = cells.find((c) => c.p1 === 3 && c.p2 === 1);
    const hardSecond = cells.find((c) => c.p1 === 1 && c.p2 === 3);
    expect(hardFirst?.report.wins.p1).toBeGreaterThan(hardFirst?.report.wins.p2 ?? 0);
    expect(hardSecond?.report.wins.p2).toBeGreaterThan(hardSecond?.report.wins.p1 ?? 0);
  });
});
