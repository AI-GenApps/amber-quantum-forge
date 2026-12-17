import { describe, expect, it } from "vitest";
import { MIN_REACTION_TICKS } from "../../bot/reactor";
import { AIMING, createQuickBot, crossing } from "./bot";
import { fresh, lock, makeRng, wait } from "./helpers.testkit";
import { core, sweepX, sweepY } from "./index";
import type { QuickState } from "./types";

const LEVELS = [1, 2, 3] as const;

interface Solo {
  readonly taps: { tick: number; stage: 1 | 2 }[];
  readonly shots: number;
  readonly hits: number;
  readonly smallHits: number;
  readonly state: QuickState;
}

/** One bot plays seat 2 alone for up to `steps` steps; every action is checked against the rules. */
const solo = (level: 1 | 2 | 3, seed: number, steps: number): Solo => {
  const bot = createQuickBot();
  const rng = makeRng(seed);
  let state = fresh(seed);
  const taps: { tick: number; stage: 1 | 2 }[] = [];
  let shots = 0;
  let hits = 0;
  let smallHits = 0;
  for (let i = 0; i < steps && state.winner === null && state.points.p1 === 0; i += 1) {
    const action = bot.pick(core.view(state, "p2"), rng, level);
    if (action !== null) {
      expect(core.isLegal(state, "p2", action)).toBe(true);
      const stage = state.ranges.p2.stage;
      taps.push({ tick: state.tick, stage });
      const boards = state.ranges.p2.boards;
      state = lock(state, "p2");
      if (stage === 2) {
        shots += 1;
        const hit = state.ranges.p2.lastShot?.hit ?? null;
        if (hit !== null) {
          hits += 1;
          if (boards.find((b) => b.id === hit)?.small) smallHits += 1;
        }
      }
    }
    state = wait(state, 1);
  }
  return { taps, shots, hits, smallHits, state };
};

const rate = (level: 1 | 2 | 3) => {
  let shots = 0;
  let hits = 0;
  let smallHits = 0;
  for (let seed = 1; seed <= 20; seed += 1) {
    const run = solo(level, seed, 3000);
    shots += run.shots;
    hits += run.hits;
    smallHits += run.smallHits;
  }
  return { shots, hits, smallHits, rate: hits / shots };
};

describe("20 quick shot: bot", () => {
  it("is on the core and does nothing at step 0 (it must react first)", () => {
    expect(core.bot).toBeDefined();
    for (const level of LEVELS) {
      expect(createQuickBot().pick(core.view(fresh(), "p2"), makeRng(1), level)).toBeNull();
    }
  });

  it.each(LEVELS)("level %s taps only when the rules accept a lock, until it wins", (level) => {
    const run = solo(level, 5, 6000);
    expect(run.taps.length).toBeGreaterThan(10);
    expect(run.shots).toBeGreaterThan(3);
  });

  it("never taps faster than the 8-step floor of the reactor", () => {
    for (const level of LEVELS) {
      const { taps } = solo(level, 7, 2500);
      expect(taps[0]?.tick).toBeGreaterThanOrEqual(MIN_REACTION_TICKS);
      for (let i = 1; i < taps.length; i += 1) {
        if (taps[i]?.stage === 2) {
          // second tap of a shot: at least the reaction floor after the first
          expect((taps[i]?.tick ?? 0) - (taps[i - 1]?.tick ?? 0)).toBeGreaterThanOrEqual(
            MIN_REACTION_TICKS,
          );
        }
      }
    }
  });

  it("hits about 30% of its shots at easy, 55% at medium and 78% at hard", () => {
    const [easy, medium, hard] = [rate(1), rate(2), rate(3)];
    expect(easy.rate).toBeGreaterThan(0.18);
    expect(easy.rate).toBeLessThan(0.42);
    expect(medium.rate).toBeGreaterThan(0.45);
    expect(medium.rate).toBeLessThan(0.72);
    expect(hard.rate).toBeGreaterThan(0.68);
    expect(hard.rate).toBeLessThan(0.93);
  });

  it("goes for big boards at easy and for small boards at hard", () => {
    const [easy, hard] = [rate(1), rate(3)];
    // a small board is up only part of the time, so the hard bot's share is well under all of its hits
    expect(easy.smallHits / easy.hits).toBeLessThan(0.1);
    expect(hard.smallHits / hard.hits).toBeGreaterThan(0.25);
  });

  it("waits about 0.35 s between its taps at easy, less at the sharper levels", () => {
    const gap = (level: 1 | 2 | 3) => {
      const gaps: number[] = [];
      for (let seed = 1; seed <= 10; seed += 1) {
        const { taps } = solo(level, seed, 1200);
        taps.forEach((tap, i) => {
          if (tap.stage === 2) gaps.push(tap.tick - (taps[i - 1]?.tick ?? 0));
        });
      }
      return gaps;
    };
    expect(Math.min(...gap(1))).toBeGreaterThanOrEqual(AIMING[1].reaction.meanTicks - 6);
    expect(Math.min(...gap(3))).toBeLessThan(Math.min(...gap(1)) + 40);
  });

  it("finds the step a sweep reads closest to a wanted value", () => {
    expect(crossing((t) => sweepX(0, t), 0, 84, 180)).toBe(21);
    expect(crossing((t) => sweepX(0, t), 30, 84, 180)).toBe(63);
    expect(crossing((t) => sweepY(0, t), 0, 66, 150)).toBe(16);
  });

  it("does nothing during the recovery or after the win, and starts afresh after reset", () => {
    const bot = createQuickBot();
    const rng = makeRng(2);
    const state = fresh();
    const view = core.view(state, "p2");
    const recovering = { ...view, range: { ...view.range, recoveryUntil: 500 } };
    for (let tick = 0; tick < 400; tick += 1) {
      expect(bot.pick({ ...recovering, tick }, rng, 3)).toBeNull();
      expect(bot.pick({ ...view, tick, winner: "p1" as const }, rng, 3)).toBeNull();
    }
    bot.reset?.();
    let tapped = false;
    for (let tick = 0; tick < 200 && !tapped; tick += 1) {
      tapped = bot.pick({ ...view, tick }, rng, 3) !== null;
    }
    expect(tapped).toBe(true);
  });

  it("is deterministic for the same seed", () => {
    for (const level of LEVELS) {
      expect(solo(level, 21, 900).taps).toEqual(solo(level, 21, 900).taps);
    }
  });
});
