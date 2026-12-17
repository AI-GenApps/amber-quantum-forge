import { describe, expect, it } from "vitest";
import { CHEESE_BOT_LEVELS, createCheeseBot } from "./bot";
import { fresh, makeRng, press, wait } from "./helpers.testkit";
import { core } from "./index";
import { angleDiff } from "./mice";
import { bearingTo } from "./nav";
import type { CheeseState, Paw } from "./types";

const LEVELS = [1, 2, 3] as const;
type Level = (typeof LEVELS)[number];

const quiet = (patch: Partial<CheeseState> = {}): CheeseState => ({
  ...fresh(),
  nextPawAt: 1_000_000,
  ...patch,
});

/** Plays one seat's bot alone for `steps` steps, checking every action against the rules. */
const solo = (level: Level, seed: number, steps: number) => {
  const bot = createCheeseBot();
  const rng = makeRng(seed);
  let state = fresh(seed);
  const log: { tick: number; down: boolean }[] = [];
  for (let i = 0; i < steps && core.outcome(state) === null; i += 1) {
    const action = bot.pick(core.view(state, "p2"), rng, level);
    if (action !== null) {
      expect(core.isLegal(state, "p2", action)).toBe(true);
      expect(action.down).not.toBe(state.mice.p2.pressed);
      log.push({ tick: state.tick, down: action.down });
      state = press(state, "p2", action.down);
    }
    state = wait(state, 1);
  }
  return { state, log };
};

describe("80 cheese dash: bot", () => {
  it("is on the core and returns null when the round is decided", () => {
    expect(core.bot).toBeDefined();
    const won: CheeseState = { ...fresh(), winner: "p1" };
    for (const level of LEVELS) {
      expect(createCheeseBot().pick(core.view(won, "p2"), makeRng(1), level)).toBeNull();
    }
  });

  it.each(LEVELS)("level %s only submits presses the rules accept and picks up cheese", (level) => {
    const { state, log } = solo(level, 3, 3000);
    expect(log.length).toBeGreaterThan(4);
    expect(state.scores.p2).toBeGreaterThan(0);
  });

  it("is deterministic for the same seed", () => {
    for (const level of LEVELS) {
      expect(solo(level, 21, 900).log).toEqual(solo(level, 21, 900).log);
    }
  });

  it("collects faster at higher levels", () => {
    const cheese = (level: Level) => {
      let total = 0;
      for (let seed = 1; seed <= 8; seed += 1) total += solo(level, seed, 1500).state.scores.p2;
      return total;
    };
    expect(cheese(3)).toBeGreaterThan(cheese(1));
    expect(cheese(2)).toBeGreaterThanOrEqual(cheese(1));
  });

  it("presses only while the heading error is within the tolerance", () => {
    for (const level of LEVELS) {
      const bot = createCheeseBot();
      const tolerance = CHEESE_BOT_LEVELS[level].tolerance;
      const base = quiet({ cheese: { x: 180, y: 320 } });
      const aimed = (offset: number): CheeseState => {
        const m = base.mice.p2;
        const bearing = (Math.atan2(320 - m.y, 180 - m.x) * 180) / Math.PI;
        return { ...base, mice: { ...base.mice, p2: { ...m, heading: bearing + offset } } };
      };
      const view = (s: CheeseState) => core.view(s, "p2");
      const lapseFree = { chance: () => false } as never;
      expect(bot.pick(view(aimed(tolerance - 2)), lapseFree, level)).toEqual({
        type: "press",
        down: true,
      });
      bot.reset?.();
      expect(bot.pick(view(aimed(tolerance + 20)), lapseFree, level)).toBeNull();
    }
  });

  it("lets go late: it keeps pressing for the release delay once the heading is off", () => {
    const bot = createCheeseBot();
    const rng = makeRng(1);
    const base = quiet({ cheese: { x: 180, y: 320 } });
    const m = base.mice.p2;
    const off = {
      ...base,
      mice: {
        ...base.mice,
        p2: { ...m, pressed: true, heading: bearingTo(m, { x: 180, y: 320 }) + 90 },
      },
    };
    const delay = CHEESE_BOT_LEVELS[1].releaseDelay;
    let released = -1;
    for (let i = 0; i < delay + 5 && released < 0; i += 1) {
      const action = bot.pick(core.view({ ...off, tick: 100 + i }, "p2"), rng, 1);
      if (action !== null) released = i;
    }
    expect(released).toBe(delay);
  });

  it("does nothing while dazed, and with no cheese out it stands still", () => {
    const bot = createCheeseBot();
    const rng = makeRng(1);
    const base = quiet();
    const dazed = {
      ...base,
      mice: { ...base.mice, p2: { ...base.mice.p2, dazed: 40, pressed: true } },
    };
    expect(bot.pick(core.view(dazed, "p2"), rng, 3)).toBeNull();
    const none = {
      ...base,
      cheese: null,
      mice: { ...base.mice, p2: { ...base.mice.p2, pressed: true } },
    };
    let action = null;
    for (let i = 0; i < 12 && action === null; i += 1) {
      action = bot.pick(core.view({ ...none, tick: 50 + i }, "p2"), rng, 3);
    }
    expect(action).toEqual({ type: "press", down: false });
  });

  it("skips a press now and then at the easy level (a lapse), never at hard", () => {
    const skipped = (level: Level) => {
      let skips = 0;
      for (let seed = 1; seed <= 200; seed += 1) {
        const bot = createCheeseBot();
        const base = quiet({ cheese: { x: 180, y: 320 } });
        const m = base.mice.p2;
        const aimed = {
          ...base,
          mice: { ...base.mice, p2: { ...m, heading: bearingTo(m, { x: 180, y: 320 }) } },
        };
        if (bot.pick(core.view(aimed, "p2"), makeRng(seed), level) === null) skips += 1;
      }
      return skips;
    };
    expect(skipped(1)).toBeGreaterThan(5);
    expect(skipped(3)).toBe(0);
  });

  it("waits out a lapse for half a second before it tries again", () => {
    const bot = createCheeseBot({ ...CHEESE_BOT_LEVELS, 1: { ...CHEESE_BOT_LEVELS[1], lapse: 1 } });
    const rng = makeRng(1);
    const base = quiet({ cheese: { x: 180, y: 320 } });
    const m = base.mice.p2;
    const aimed = {
      ...base,
      mice: { ...base.mice, p2: { ...m, heading: bearingTo(m, { x: 180, y: 320 }) } },
    };
    const at = (tick: number) => bot.pick(core.view({ ...aimed, tick }, "p2"), rng, 1);
    expect(at(10)).toBeNull();
    expect(at(25)).toBeNull();
    expect(at(39)).toBeNull();
    expect(at(40)).toEqual({ type: "press", down: true });
  });

  describe("paws", () => {
    const strip: Paw = { id: 7, side: "left", y: 320, born: 0, hit: [] };
    const inside = (): CheeseState => {
      const base = quiet({ paws: [strip], cheese: { x: 330, y: 80 } });
      return {
        ...base,
        mice: { ...base.mice, p2: { ...base.mice.p2, x: 100, y: 330, heading: 90 } },
      };
    };

    it("steps out of a strip only after its reaction time, and sooner at higher levels", () => {
      const firstMove = (level: Level): number => {
        const bot = createCheeseBot();
        const rng = { chance: () => false } as never;
        for (let i = 0; i < 80; i += 1) {
          const state = { ...inside(), tick: i };
          const action = bot.pick(core.view(state, "p2"), rng, level);
          if (action?.down) return i;
        }
        return 80;
      };
      const [easy, medium, hard] = [firstMove(1), firstMove(2), firstMove(3)];
      expect(hard).toBeLessThan(medium);
      expect(medium).toBeLessThan(easy);
    });

    it("ignores a paw when the cheese is close at the easy level only", () => {
      const nearCheese = (): CheeseState => ({ ...inside(), cheese: { x: 100, y: 270 } });
      const lateAction = (level: Level) => {
        const bot = createCheeseBot();
        const rng = { chance: () => false } as never;
        bot.pick(core.view({ ...nearCheese(), tick: 0 }, "p2"), rng, level);
        return bot.pick(core.view({ ...nearCheese(), tick: 60 }, "p2"), rng, level);
      };
      // the cheese is up, the mouse faces down: easy stays after the cheese, medium steps out down
      expect(lateAction(1)).toBeNull();
      expect(lateAction(2)).toEqual({ type: "press", down: true });
    });

    it("plans a path round a strip at hard, but runs straight through at medium", () => {
      const base = quiet({ paws: [{ ...strip, y: 320 }], cheese: { x: 60, y: 520 } });
      const start = { ...base, mice: { ...base.mice, p2: { ...base.mice.p2, x: 60, y: 120 } } };
      const aimed = (level: Level) => {
        const bot = createCheeseBot();
        bot.pick(core.view({ ...start, tick: 0 }, "p2"), makeRng(1), level);
        const m = start.mice.p2;
        const toCheese = bearingTo(m, { x: 60, y: 520 });
        const faced = {
          ...start,
          tick: 20,
          mice: { ...start.mice, p2: { ...m, heading: toCheese } },
        };
        return bot.pick(core.view(faced, "p2"), { chance: () => false } as never, level);
      };
      expect(aimed(2)).toEqual({ type: "press", down: true });
      expect(aimed(3)).toBeNull();
    });

    it("forgets a paw that has gone, so a new paw with the same id is seen afresh", () => {
      const bot = createCheeseBot();
      const rng = makeRng(1);
      bot.pick(core.view({ ...inside(), tick: 0 }, "p2"), rng, 3);
      bot.pick(core.view({ ...quiet(), tick: 5 }, "p2"), rng, 3);
      const again = bot.pick(core.view({ ...inside(), tick: 6 }, "p2"), rng, 3);
      expect(again).toBeNull();
    });

    it("routes round a strip at hard, where easy and medium are caught by the paw", () => {
      const dazedOf = (level: Level): number => {
        let dazed = 0;
        for (let seed = 1; seed <= 20; seed += 1) {
          const bot = createCheeseBot();
          const rng = makeRng(seed);
          const base = quiet({ cheese: { x: 60, y: 500 }, paws: [{ ...strip, born: 0 }] });
          let state: CheeseState = {
            ...base,
            mice: {
              ...base.mice,
              p2: { ...base.mice.p2, x: 60, y: 60, heading: 90, pressed: true },
            },
          };
          let hit = false;
          for (let i = 0; i < 130; i += 1) {
            const a = bot.pick(core.view(state, "p2"), rng, level);
            if (a !== null) state = press(state, "p2", a.down);
            state = wait(state, 1);
            if (state.mice.p2.dazed > 0) hit = true;
          }
          if (hit) dazed += 1;
        }
        return dazed;
      };
      expect(dazedOf(1)).toBe(20);
      expect(dazedOf(3)).toBeLessThan(5);
    });
  });

  it("turns toward a cheese behind it by pressing only once it faces it", () => {
    const bot = createCheeseBot();
    const rng = makeRng(4);
    let state = quiet({ cheese: { x: 180, y: 320 } });
    let pressedAt = -1;
    for (let i = 0; i < 400 && pressedAt < 0; i += 1) {
      const a = bot.pick(core.view(state, "p2"), rng, 3);
      if (a !== null) {
        pressedAt = i;
        const m = state.mice.p2;
        expect(
          Math.abs(angleDiff(m.heading, bearingTo(m, { x: 180, y: 320 }))),
        ).toBeLessThanOrEqual(8);
      }
      state = wait(state, 1);
    }
    expect(pressedAt).toBeGreaterThanOrEqual(0);
  });
});
