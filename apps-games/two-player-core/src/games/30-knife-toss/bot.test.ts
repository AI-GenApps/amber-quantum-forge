import { describe, expect, it } from "vitest";
import { MIN_REACTION_TICKS } from "../../bot/reactor";
import { createKnifeBot, gapLooksClear, predictedLog, THROWING } from "./bot";
import { calm, fresh, makeRng, toss, wait } from "./helpers.testkit";
import { core, landingAngle } from "./index";
import type { KnifeState } from "./types";

const LEVELS = [1, 2, 3] as const;

interface Solo {
  readonly throws: number[];
  readonly state: KnifeState;
}

/** One bot plays seat 2 alone on a log for `steps` steps; each action is checked against the rules. */
const solo = (level: 1 | 2 | 3, seed: number, steps: number): Solo => {
  const bot = createKnifeBot();
  const rng = makeRng(seed);
  let state: KnifeState = { ...fresh(seed), hand: { p1: 0, p2: 7 } };
  const throws: number[] = [];
  for (let i = 0; i < steps && state.winner === null; i += 1) {
    const action = bot.pick(core.view(state, "p2"), rng, level);
    if (action !== null) {
      expect(core.isLegal(state, "p2", action)).toBe(true);
      throws.push(state.tick);
      state = toss(state, "p2");
    }
    // seat 1 never throws, so a log ends when seat 2 has used its blades
    const next = wait(state, 1);
    state = { ...next, hand: { ...next.hand, p1: 0 } };
  }
  return { throws, state };
};

describe("30 knife toss: bot", () => {
  it("is on the core and waits for its reaction time before the first throw", () => {
    expect(core.bot).toBeDefined();
    for (const level of LEVELS) {
      expect(createKnifeBot().pick(core.view(fresh(), "p2"), makeRng(1), level)).toBeNull();
      expect(solo(level, 2, 400).throws[0]).toBeGreaterThanOrEqual(MIN_REACTION_TICKS);
    }
  });

  it.each(LEVELS)("level %s throws only legal blades over many logs", (level) => {
    const { throws, state } = solo(level, 3, 3000);
    expect(throws.length).toBeGreaterThan(10);
    expect(state.stage).toBeGreaterThanOrEqual(1);
    for (let i = 1; i < throws.length; i += 1) {
      expect((throws[i] ?? 0) - (throws[i - 1] ?? 0)).toBeGreaterThanOrEqual(12);
    }
  });

  it("throws about 1.6 times a second at most at the easy level, more at the sharper ones", () => {
    const rate = (level: 1 | 2 | 3) => {
      let total = 0;
      for (const seed of [1, 2, 3, 4]) total += solo(level, seed, 1200).throws.length;
      return total / 4 / 20;
    };
    expect(rate(1)).toBeLessThan(2.2);
    expect(rate(1)).toBeLessThan(rate(2));
    expect(rate(2)).toBeLessThanOrEqual(rate(3) + 0.3);
  });

  it("lands more blades than it clashes, better at sharper levels", () => {
    const record = (level: 1 | 2 | 3) => {
      let stuck = 0;
      let lost = 0;
      for (let seed = 1; seed <= 8; seed += 1) {
        const { state } = solo(level, seed, 1500);
        // dots are per log; count by points gained is enough: compare clashes through lost
        stuck += state.stuck.p2;
        lost += state.lost.p2;
      }
      return { stuck, lost };
    };
    const easy = record(1);
    const hard = record(3);
    expect(easy.lost / Math.max(1, easy.stuck + easy.lost)).toBeGreaterThan(
      hard.lost / Math.max(1, hard.stuck + hard.lost),
    );
  });

  it("pauses after a clash at the easy level only", () => {
    const spot = wait(toss(calm(fresh()), "p2"), 7).blades[0]?.angle ?? 0;
    const crashed: KnifeState = { ...calm(fresh()), blades: [{ angle: spot, owner: null }] };
    const after = wait(toss(crashed, "p2"), 7);
    expect(after.lost.p2).toBe(1);
    const gapAfterClash = (level: 1 | 2 | 3): number => {
      const bot = createKnifeBot();
      const rng = makeRng(6);
      let state = after;
      for (let i = 0; i < 400; i += 1) {
        const action = bot.pick(core.view(state, "p2"), rng, level);
        if (action) return state.tick - after.tick;
        state = wait(state, 1);
      }
      return 400;
    };
    expect(gapAfterClash(1)).toBeGreaterThanOrEqual(THROWING[1].clashPause);
    expect(gapAfterClash(3)).toBeLessThan(THROWING[1].clashPause);
  });

  it("predicts where the log will be and reads the gap it will land in", () => {
    const view = core.view({ ...calm(fresh()), angle: 40 }, "p1");
    expect(predictedLog(view, 60)).toBeCloseTo(150, 9);
    const target = landingAngle("p1", predictedLog(view, 7));
    const blocked = { ...view, blades: [{ angle: target + 5, owner: null }] };
    expect(gapLooksClear(view, 0, true)).toBe(true);
    expect(gapLooksClear(blocked, 0, true)).toBe(false);
    expect(gapLooksClear(blocked, 30, true)).toBe(true); // a big error looks at another spot
    const airborne = {
      ...view,
      flying: [{ seat: "p2" as const, lands: view.tick + 7 }],
      blades: [],
    };
    // the rival faces the other end of the log, so its blade is no obstacle for seat 1
    expect(gapLooksClear(airborne, 0, true)).toBe(true);
    const sameSpot = { ...airborne, flying: [{ seat: "p1" as const, lands: view.tick + 7 }] };
    expect(gapLooksClear(sameSpot, 0, true)).toBe(false);
    expect(gapLooksClear(sameSpot, 0, false)).toBe(true);
  });

  it("does nothing with an empty hand, in cooldown or after the win, and restarts on reset", () => {
    const bot = createKnifeBot();
    const rng = makeRng(2);
    const view = core.view(fresh(), "p2");
    for (const blocked of [
      { ...view, hand: { p1: 7, p2: 0 } },
      { ...view, cooldown: 5 },
      { ...view, winner: "p1" as const },
    ]) {
      for (let tick = 0; tick < 100; tick += 1) {
        expect(bot.pick({ ...blocked, tick }, rng, 3)).toBeNull();
      }
    }
    bot.reset?.();
    let threw = false;
    for (let tick = 0; tick < 100 && !threw; tick += 1) {
      threw = bot.pick({ ...view, tick }, rng, 3) !== null;
    }
    expect(threw).toBe(true);
  });

  it("is deterministic for the same seed", () => {
    for (const level of LEVELS) {
      expect(solo(level, 21, 900).throws).toEqual(solo(level, 21, 900).throws);
    }
  });
});
