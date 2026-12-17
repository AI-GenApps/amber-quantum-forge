import { describe, expect, it } from "vitest";
import { createMoleBot, MIN_GAP_TICKS, MOLE_BOT_LEVELS } from "./bot";
import { fresh, makeRng, tap, wait, withMoles } from "./helpers.testkit";
import { core } from "./index";
import type { Mole, MoleState } from "./types";

const LEVELS = [1, 2, 3] as const;

/** Runs one bot alone on the mirrored field for `steps` steps and returns its taps. */
const play = (level: 1 | 2 | 3, seed: number, steps: number) => {
  const bot = createMoleBot();
  const rng = makeRng(seed);
  let state: MoleState = fresh(seed);
  const taps: { tick: number; hole: number; kind: string | undefined }[] = [];
  for (let i = 0; i < steps && core.outcome(state) === null; i += 1) {
    const action = bot.pick(core.view(state, "p2"), rng, level);
    if (action !== null) {
      expect(core.isLegal(state, "p2", action)).toBe(true);
      const mole = state.moles.p2.find((m) => m.hole === action.hole);
      taps.push({ tick: state.tick, hole: action.hole, kind: mole?.kind });
      state = tap(state, "p2", action.hole);
    }
    state = wait(state, 1, seed * 1000 + i);
  }
  return { taps, state };
};

describe("43 mole pop: bot", () => {
  it("is on the core and does nothing on an empty field", () => {
    expect(core.bot).toBeDefined();
    for (const level of LEVELS) {
      expect(createMoleBot().pick(core.view(fresh(), "p2"), makeRng(1), level)).toBeNull();
    }
  });

  it.each(LEVELS)("level %s only taps legal holes that hold a mole", (level) => {
    const { taps } = play(level, 3, 60 * 60);
    expect(taps.length).toBeGreaterThan(10);
    expect(taps.every((t) => t.kind !== undefined)).toBe(true);
  });

  it("taps mostly its own colour, and more of it at higher levels", () => {
    const tally = (level: 1 | 2 | 3) => {
      let mine = 0;
      let rival = 0;
      for (let seed = 1; seed <= 4; seed += 1) {
        for (const t of play(level, seed, 60 * 40).taps) {
          if (t.kind === "mine") mine += 1;
          else rival += 1;
        }
      }
      return { mine, rival };
    };
    const [easy, hard] = [tally(1), tally(3)];
    expect(easy.mine).toBeGreaterThan(easy.rival * 3);
    expect(hard.mine).toBeGreaterThan(hard.rival * 10);
    expect(hard.mine).toBeGreaterThan(easy.mine);
  });

  it("never taps more than once every 0.25 s", () => {
    for (const level of LEVELS) {
      const { taps } = play(level, 5, 60 * 60);
      for (let i = 1; i < taps.length; i += 1) {
        expect((taps[i]?.tick ?? 0) - (taps[i - 1]?.tick ?? 0)).toBeGreaterThanOrEqual(
          MIN_GAP_TICKS,
        );
      }
    }
  });

  it("waits out its reaction time and never beats the 8-step floor", () => {
    const bot = createMoleBot();
    const rng = makeRng(2);
    const state = withMoles([{ hole: 6, kind: "mine" }], 6);
    const first = {
      ...state,
      moles: { p1: [], p2: [{ ...(state.moles.p2[0] as Mole), bornAt: 6 }] },
    };
    let delay = 0;
    let s: MoleState = first;
    while (bot.pick(core.view(s, "p2"), rng, 3) === null && delay < 200) {
      s = { ...s, tick: s.tick + 1, moles: { ...s.moles, p2: s.moles.p2 } };
      delay += 1;
    }
    expect(delay).toBeGreaterThanOrEqual(
      MOLE_BOT_LEVELS[3].meanTicks - MOLE_BOT_LEVELS[3].spreadTicks - 1,
    );
    expect(delay).toBeLessThan(60);
  });

  it("ignores a mole that was already hit and forgets moles that left", () => {
    const bot = createMoleBot();
    const rng = makeRng(2);
    const state = withMoles([{ hole: 2, kind: "mine" }], 20);
    const hit = tap(state, "p2", 2);
    expect(bot.pick(core.view({ ...hit, tick: 400 }, "p2"), rng, 1)).toBeNull();
    expect(bot.pick(core.view(fresh(), "p2"), rng, 1)).toBeNull();
  });

  it("starts fresh after reset", () => {
    const bot = createMoleBot();
    const rng = makeRng(3);
    const state = withMoles([{ hole: 2, kind: "mine" }], 7);
    const view = core.view(state, "p2");
    let first: unknown = null;
    for (let t = 7; t < 200 && first === null; t += 1)
      first = bot.pick({ ...view, tick: t }, rng, 3);
    expect(first).not.toBeNull();
    bot.reset?.();
    expect(bot.pick({ ...view, tick: 7 }, makeRng(3), 3)).toBeNull();
  });

  it("is deterministic for the same seed", () => {
    for (const level of LEVELS)
      expect(play(level, 21, 900).taps).toEqual(play(level, 21, 900).taps);
  });
});
