import { describe, expect, it } from "vitest";
import type { BotLevel } from "../../bot/types";
import { createPuttBot, SIDE_BOT_LEVELS, TOP_BOT_LEVELS } from "./bot";
import { CHARGE_TICKS } from "./constants";
import { driveBots, GOLF_TEST_CONFIG, KICK_TEST_CONFIG, makeRng, startState } from "./fixtures";
import { PUTT_SHOT_CONFIG } from "./index";
import { chargeAt } from "./shot";
import type { PuttConfig } from "./types";
import { view } from "./view";

describe("putt bot: only legal actions", () => {
  const configs: [string, PuttConfig][] = [
    ["side pull", PUTT_SHOT_CONFIG],
    ["angle and charge", KICK_TEST_CONFIG],
    ["top-down pull", GOLF_TEST_CONFIG],
  ];
  for (const [name, config] of configs) {
    for (const level of [1, 2, 3] as const) {
      it(`${name}, level ${level}: plays a whole match with legal actions only`, () => {
        const { state, actions } = driveBots(config, level);
        expect(state.stage).toBe("over");
        expect(actions.length).toBeGreaterThan(8);
        expect(actions.some((a) => a.seat === "p1")).toBe(true);
        expect(actions.some((a) => a.seat === "p2")).toBe(true);
      });
    }
  }

  it("does nothing when it is not its turn or not aiming", () => {
    const bot = createPuttBot(PUTT_SHOT_CONFIG);
    const s = startState(PUTT_SHOT_CONFIG, 1);
    expect(bot.pick(view(s, "p2"), makeRng(1), 2)).toBeNull();
  });
});

describe("putt bot: how it plays", () => {
  it("thinks for 1.2, 0.8 or 0.5 s, then aims and releases on the next step", () => {
    for (const level of [1, 2, 3] as const) {
      const { actions } = driveBots(PUTT_SHOT_CONFIG, level);
      const [aim, release] = actions;
      expect(aim?.action.type).toBe("aim");
      expect(aim?.tick).toBe(SIDE_BOT_LEVELS[level].think);
      expect(release?.action.type).toBe("release");
      expect(release?.tick).toBe(SIDE_BOT_LEVELS[level].think + 1);
    }
    expect([1, 2, 3].map((l) => SIDE_BOT_LEVELS[l as BotLevel].think)).toEqual([72, 48, 30]);
    expect([1, 2, 3].map((l) => TOP_BOT_LEVELS[l as BotLevel].think)).toEqual([72, 48, 30]);
  });

  it("aims, presses and releases when the charge meter reaches the power it wants", () => {
    const { actions } = driveBots(KICK_TEST_CONFIG, 3);
    const [aim, hold, release] = actions;
    expect(aim?.action.type).toBe("aim");
    expect(hold?.action.type).toBe("hold");
    expect(release?.action.type).toBe("release");
    expect(hold?.tick).toBe((aim?.tick ?? 0) + 1);
    const held = (release?.tick ?? 0) - (hold?.tick ?? 0);
    expect(held).toBeGreaterThanOrEqual(9);
    expect(chargeAt(held)).toBeGreaterThan(0.1);
    expect(held).toBeLessThanOrEqual(CHARGE_TICKS + 8);
  });

  it("is repeatable: the same seed gives the same actions", () => {
    expect(driveBots(PUTT_SHOT_CONFIG, 2, 5).actions).toEqual(
      driveBots(PUTT_SHOT_CONFIG, 2, 5).actions,
    );
    expect(driveBots(GOLF_TEST_CONFIG, 2, 5).actions).toEqual(
      driveBots(GOLF_TEST_CONFIG, 2, 5).actions,
    );
  });

  it("holes out with fewer strokes at a higher level", () => {
    const strokes = (level: BotLevel): number => {
      let total = 0;
      for (let seed = 1; seed <= 12; seed += 1) {
        const { state } = driveBots(PUTT_SHOT_CONFIG, level, seed);
        total +=
          state.history.reduce((n, h) => n + h.strokes.p1 + h.strokes.p2, 0) / state.history.length;
      }
      return total;
    };
    expect(strokes(3)).toBeLessThan(strokes(1));
  });

  it("plans when it first sees its turn and aims after thinking; a reset forgets the plan", () => {
    const bot = createPuttBot(PUTT_SHOT_CONFIG);
    const s = startState(PUTT_SHOT_CONFIG, 1);
    const rng = makeRng(2);
    const at = (tick: number) => view({ ...s, tick }, "p1");
    expect(bot.pick(at(10), rng, 2)).toBeNull();
    expect(bot.pick(at(10 + 47), rng, 2)).toBeNull();
    expect(bot.pick(at(10 + 48), rng, 2)).toMatchObject({ type: "aim" });
    bot.reset?.();
    expect(bot.pick(at(10 + 48), rng, 2)).toBeNull();
    expect(bot.pick(at(10 + 96), rng, 2)).toMatchObject({ type: "aim" });
  });

  it("takes a new plan for every try, so it thinks again after a lost try", () => {
    const bot = createPuttBot(PUTT_SHOT_CONFIG);
    const s = startState(PUTT_SHOT_CONFIG, 1);
    const rng = makeRng(3);
    expect(bot.pick(view({ ...s, tick: 100 }, "p1"), rng, 3)).toBeNull();
    expect(bot.pick(view({ ...s, tick: 130 }, "p1"), rng, 3)).toMatchObject({ type: "aim" });
    const next = view({ ...s, tick: 400, used: { p1: 1, p2: 0 } }, "p1");
    expect(bot.pick(next, rng, 3)).toBeNull();
    expect(bot.pick({ ...next, tick: 430 }, rng, 3)).toMatchObject({ type: "aim" });
  });
});
