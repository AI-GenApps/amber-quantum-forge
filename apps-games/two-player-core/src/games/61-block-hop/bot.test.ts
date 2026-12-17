import { describe, expect, it } from "vitest";
import { createHopBot, gauss, LAPSE, RELEASE_SD } from "./bot";
import { drop, fresh, makeRng, wait, withPad } from "./helpers.testkit";
import { core, type HopState } from "./index";

const LEVELS = [1, 2, 3] as const;

interface Drop {
  readonly offset: number;
  readonly kind: string | undefined;
}

/** Plays one seat's bot alone for `steps` steps, checking every action is legal. */
const play = (level: 1 | 2 | 3, seed: number, steps: number) => {
  const bot = createHopBot();
  const rng = makeRng(seed);
  let state: HopState = fresh(seed);
  const drops: Drop[] = [];
  for (let i = 0; i < steps && state.result === null; i += 1) {
    const action = bot.pick(core.view(state, "p2"), rng, level);
    if (action !== null) {
      expect(core.isLegal(state, "p2", action)).toBe(true);
      const pad = state.pads.p2;
      state = drop(state, "p2");
      drops.push({ offset: Math.abs(pad.x - pad.topX), kind: state.pads.p2.last?.kind });
    }
    state = wait(state, 1);
  }
  return { state, drops };
};

const meanOffset = (level: 1 | 2 | 3): number => {
  // keep the tower full width so that the offset reflects the release error alone
  const offsets: number[] = [];
  for (let seed = 1; seed <= 30; seed += 1) {
    const bot = createHopBot();
    const rng = makeRng(seed);
    let state: HopState = fresh(seed);
    for (let i = 0; i < 900; i += 1) {
      if (bot.pick(core.view(state, "p2"), rng, level) !== null) {
        offsets.push(Math.abs(state.pads.p2.x));
        state = withPad(drop(state, "p2"), "p2", { w: 120, topX: 0 });
      }
      state = wait(state, 1);
    }
  }
  return offsets.reduce((a, b) => a + b, 0) / offsets.length;
};

describe("61 block hop: bot", () => {
  it("is exported on the core and waits while the block has not reached its release point", () => {
    expect(core.bot).toBeDefined();
    const bot = createHopBot();
    const view = core.view(withPad(fresh(), "p2", { x: -140, dir: 1, topX: 0 }), "p2");
    expect(bot.pick(view, makeRng(1), 3)).toBeNull();
  });

  it.each(LEVELS)("level %s only submits drops the rules accept and drops often", (level) => {
    for (let seed = 1; seed <= 5; seed += 1) {
      const { drops } = play(level, seed, 1800);
      expect(drops.length).toBeGreaterThan(8);
    }
  });

  it("releases closer to the tower centre at higher levels", () => {
    const easy = meanOffset(1);
    const medium = meanOffset(2);
    const hard = meanOffset(3);
    expect(easy).toBeGreaterThan(medium);
    expect(medium).toBeGreaterThan(hard);
    expect(RELEASE_SD[1]).toBeGreaterThan(RELEASE_SD[2]);
    expect(RELEASE_SD[2]).toBeGreaterThan(RELEASE_SD[3]);
    expect(hard).toBeLessThan(10);
    expect(hard).toBeGreaterThan(0);
  });

  it("scores more at higher levels over a round", () => {
    const total = (level: 1 | 2 | 3) => {
      let sum = 0;
      for (let seed = 1; seed <= 20; seed += 1) sum += play(level, seed, 1800).state.pads.p2.points;
      return sum;
    };
    expect(total(3)).toBeGreaterThan(total(1));
    expect(total(2)).toBeGreaterThan(total(1));
  });

  it("makes perfect drops at hard and the odd miss at easy once the tower is narrow", () => {
    const hard = Array.from({ length: 10 }, (_, s) => play(3, s + 1, 1800).drops).flat();
    const easy = Array.from({ length: 10 }, (_, s) => play(1, s + 1, 1800).drops).flat();
    const share = (drops: Drop[], kind: string) =>
      drops.filter((d) => d.kind === kind).length / drops.length;
    expect(share(hard, "perfect")).toBeGreaterThan(share(easy, "perfect"));
    expect(share(easy, "miss")).toBeGreaterThan(0);
    expect(share(easy, "miss")).toBeLessThan(0.4);
  });

  it("never drops during the hop beat or the stun", () => {
    for (const level of LEVELS) {
      const bot = createHopBot();
      const rng = makeRng(2);
      let state: HopState = drop(withPad(fresh(), "p2", { x: 0 }), "p2");
      for (let i = 0; i < 29; i += 1) {
        expect(bot.pick(core.view(state, "p2"), rng, level)).toBeNull();
        state = wait(state, 1);
      }
    }
  });

  it("is quiet when the round is over and starts a new plan after reset", () => {
    const bot = createHopBot();
    const done = wait(fresh(), 1800);
    expect(bot.pick(core.view(done, "p2"), makeRng(1), 3)).toBeNull();
    bot.reset?.();
    // a plan made for the old pass must not outlive the reset
    const live = withPad(fresh(), "p2", { x: -100, dir: 1 });
    const fired = (b: ReturnType<typeof createHopBot>): number => {
      let state = live;
      const rng = makeRng(2);
      for (let i = 0; i < 200; i += 1) {
        if (b.pick(core.view(state, "p2"), rng, 3) !== null) return i;
        state = wait(state, 1);
      }
      return -1;
    };
    const first = fired(bot);
    bot.reset?.();
    expect(fired(bot)).toBe(first);
    expect(first).toBeGreaterThan(0);
  });

  it("skips a pass now and then at easy but never at hard", () => {
    expect(LAPSE[1]).toBeGreaterThan(LAPSE[2]);
    expect(LAPSE[3]).toBe(0);
    let skipped = 0;
    for (let seed = 1; seed <= 200; seed += 1) {
      const bot = createHopBot();
      // the block starts left of the tower and moves right, so the release point is ahead
      let fired = false;
      let state = withPad(fresh(), "p2", { x: -100, dir: 1 });
      const rng = makeRng(seed);
      for (let i = 0; i < 150 && !fired; i += 1) {
        fired = bot.pick(core.view(state, "p2"), rng, 1) !== null;
        state = wait(state, 1);
      }
      if (!fired) skipped += 1;
    }
    expect(skipped).toBeGreaterThan(2);
    expect(skipped).toBeLessThan(40);
  });

  it("draws bell-shaped numbers around zero", () => {
    const rng = makeRng(1);
    const values = Array.from({ length: 4000 }, () => gauss(rng));
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const spread = Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length);
    expect(Math.abs(mean)).toBeLessThan(0.1);
    expect(spread).toBeGreaterThan(0.9);
    expect(spread).toBeLessThan(1.1);
  });

  it("is deterministic for the same seed", () => {
    for (const level of LEVELS) {
      expect(play(level, 12, 1800).drops).toEqual(play(level, 12, 1800).drops);
    }
  });
});
