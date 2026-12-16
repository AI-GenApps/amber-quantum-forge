import { describe, expect, it } from "vitest";
import { BOT_LEVELS, type BotLevel } from "../../bot/types";
import type { Seat } from "../../match/seats";
import { ball, context, fresh, makeRng, table } from "./helpers.testkit";
import {
  chooseTarget,
  core,
  createGatorBot,
  GATOR_BOT_LEVELS,
  type GatorBotLevel,
  type GatorState,
  NECK_TICKS,
} from "./index";

interface Tap {
  readonly at: number;
  readonly ball: number | null;
  readonly own: boolean;
}

/** The bot plays `seat` alone on a seeded pool for `steps` steps; every action must be legal. */
const play = (
  bot: ReturnType<typeof createGatorBot>,
  level: BotLevel,
  seed: number,
  steps: number,
  seat: Seat = "p2",
  start: GatorState = fresh(seed),
): { taps: Tap[]; end: GatorState } => {
  let state = start;
  const rng = makeRng(seed * 7 + level);
  const world = makeRng(seed);
  const taps: Tap[] = [];
  bot.reset?.();
  for (let i = 0; i < steps && core.outcome(state) === null; i += 1) {
    const action = bot.pick(core.view(state, seat), rng, level);
    if (action) {
      expect(core.isLegal(state, seat, action)).toBe(true);
      const target = state.balls.find((b) => b.id === action.ball);
      taps.push({ at: state.tick, ball: action.ball, own: target?.colour === seat });
      state = core.apply(state, seat, action, context);
    }
    state = core.step?.(state, { rng: world }) ?? state;
  }
  return { taps, end: state };
};

const mean = (values: readonly number[]): number =>
  values.reduce((a, b) => a + b, 0) / values.length;

describe("70 gobble gators: choosing a ball", () => {
  const state = table([
    ball(1, "p1", "p1", 0), // 120 from the line
    ball(2, "p1", "p1", 10, { y: 340 + 0 }), // 20 from the line, far from the mouth
    ball(3, "p2", "p1", 0, { y: 330 }), // rival colour
    ball(4, "p1", "p1", 0, { vx: 4 }), // still rolling
    ball(5, "p1", "p2", 0), // the rival's half
    ball(6, "p1", "p1", 0, { y: 600, claimed: "p1" }), // already claimed
  ]);
  const view = core.view(state, "p1");

  it("easy takes the own-colour ball nearest its mouth, medium and hard the one by the line", () => {
    expect(chooseTarget(view, 1)?.id).toBe(1);
    expect(chooseTarget(view, 2)?.id).toBe(2);
    expect(chooseTarget(view, 3)?.id).toBe(2);
  });

  it("skips rival colours, rolling balls, claimed balls and balls in the rival half", () => {
    for (const level of BOT_LEVELS) {
      const only = table([
        ball(3, "p2", "p1"),
        ball(4, "p1", "p1", 0, { vx: 4 }),
        ball(5, "p1", "p2"),
        ball(6, "p1", "p1", 20, { claimed: "p1" }),
      ]);
      expect(chooseTarget(core.view(only, "p1"), level)).toBeNull();
    }
  });
});

describe("70 gobble gators: bot behaviour", () => {
  it("only submits legal taps at every level, from either seat", () => {
    for (const level of BOT_LEVELS) {
      for (const seat of ["p1", "p2"] as const) {
        const bot = createGatorBot();
        for (let seed = 1; seed <= 8; seed += 1) {
          expect(play(bot, level, seed, 2400, seat).taps.length).toBeGreaterThan(0);
        }
      }
    }
  });

  it("never taps empty water, never taps again before its neck is home", () => {
    for (const level of BOT_LEVELS) {
      const bot = createGatorBot();
      for (let seed = 1; seed <= 8; seed += 1) {
        const { taps } = play(bot, level, seed, 3000);
        for (const tap of taps) expect(tap.ball).not.toBeNull();
        for (let i = 1; i < taps.length; i += 1) {
          expect((taps[i] as Tap).at - (taps[i - 1] as Tap).at).toBeGreaterThanOrEqual(NECK_TICKS);
        }
      }
    }
  });

  it("waits at least the reaction floor after a ball is there to eat", () => {
    for (const level of BOT_LEVELS) {
      const bot = createGatorBot();
      for (let seed = 1; seed <= 40; seed += 1) {
        const first = play(bot, level, seed, 200, "p2", table([ball(1, "p2", "p2")])).taps[0];
        if (first) expect(first.at).toBeGreaterThanOrEqual(8);
      }
    }
  });

  it("reacts faster at higher levels, near each level's mean", () => {
    const reaction = (level: BotLevel): number => {
      const bot = createGatorBot();
      const times: number[] = [];
      for (let seed = 1; seed <= 300; seed += 1) {
        const first = play(bot, level, seed, 300, "p2", table([ball(1, "p2", "p2")])).taps[0];
        if (first) times.push(first.at);
      }
      return mean(times);
    };
    const [easy, medium, hard] = [reaction(1), reaction(2), reaction(3)] as const;
    expect(easy).toBeGreaterThan(medium);
    expect(medium).toBeGreaterThan(hard);
    for (const [level, measured] of [
      [1, easy],
      [2, medium],
      [3, hard],
    ] as const) {
      const row = GATOR_BOT_LEVELS[level];
      expect(measured).toBeGreaterThan(row.meanTicks - 4);
      expect(measured).toBeLessThan(row.meanTicks + row.lapse * row.meanTicks * 2 + 6);
    }
  });

  it("reaches 50 points sooner at higher levels when it has the pool to itself", () => {
    const finishTime = (level: BotLevel): number => {
      const bot = createGatorBot();
      const times: number[] = [];
      for (let seed = 1; seed <= 6; seed += 1) {
        const { end } = play(bot, level, seed, 60_000, "p2");
        expect(core.outcome(end)).toEqual({ winner: "p2" });
        times.push(end.tick);
      }
      return mean(times);
    };
    const [easy, hard] = [finishTime(1), finishTime(3)];
    expect(hard).toBeLessThan(easy);
  });

  it("eats a rival-colour ball now and then at easy, almost never at hard", () => {
    const wrong = (level: BotLevel): number => {
      const bot = createGatorBot();
      let count = 0;
      for (let seed = 1; seed <= 20; seed += 1) {
        count += play(bot, level, seed, 3000).taps.filter((t) => !t.own).length;
      }
      return count;
    };
    expect(wrong(1)).toBeGreaterThan(0);
    expect(wrong(1)).toBeGreaterThan(wrong(3));
  });

  it("always goes for a rival ball when the chance is one, and only when one is there", () => {
    const all: GatorBotLevel = { meanTicks: 12, spreadTicks: 2, lapse: 0, wrong: 1 };
    const bot = createGatorBot({ 1: all, 2: all, 3: all });
    const mixed = table([ball(1, "p2", "p2"), ball(2, "p1", "p2", 60)]);
    expect(play(bot, 2, 1, 80, "p2", mixed).taps[0]).toMatchObject({ ball: 2, own: false });
    const onlyOwn = table([ball(1, "p2", "p2")]);
    expect(play(bot, 2, 1, 80, "p2", onlyOwn).taps[0]).toMatchObject({ ball: 1, own: true });
  });

  it("does nothing with no own-colour ball at rest in its half", () => {
    const bot = createGatorBot();
    const rng = makeRng(1);
    const none = core.view(table([ball(1, "p1", "p2"), ball(2, "p2", "p1")]), "p2");
    for (let i = 0; i < 100; i += 1) expect(bot.pick({ ...none, tick: i }, rng, 3)).toBeNull();
  });

  it("holds its target until it is gone, then answers the next ball", () => {
    const bot = createGatorBot();
    const start = table([ball(1, "p2", "p2", 0), ball(2, "p2", "p2", 80)]);
    const { taps } = play(bot, 3, 4, 300, "p2", start);
    expect(taps.map((t) => t.ball)).toEqual([1, 2]);
  });

  it("answers a cue once and starts fresh after reset", () => {
    const bot = createGatorBot();
    const first = play(bot, 3, 5, 200, "p2", table([ball(1, "p2", "p2")]));
    expect(first.taps).toHaveLength(1);
    const again = play(bot, 3, 5, 200, "p2", table([ball(1, "p2", "p2")]));
    expect(again.taps).toEqual(first.taps);
  });

  it("reads only the public view, so a seed gives the same taps", () => {
    for (const level of BOT_LEVELS) {
      const run = () => play(createGatorBot(), level, 12, 1500).taps;
      expect(run()).toEqual(run());
    }
  });
});
