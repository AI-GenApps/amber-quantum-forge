import type { Rng } from "@web-games/kit";
import { MIN_REACTION_TICKS } from "../../bot/reactor";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { safeSide } from "./rules";
import { CHOP_GAP, type ChopAction, type Side, type TimberView } from "./types";

/** How one level chops. Times are fixed steps (60 a second). */
export interface TimberLevel {
  readonly chopsPerSecond: number;
  /** Each gap is the interval plus or minus this share. */
  readonly jitter: number;
  /** Segments ahead the bot reads, counting the one about to drop to head height. */
  readonly reads: number;
  /** Share of chops that go to the wrong side when a branch is coming. */
  readonly wrongRate: number;
  /** Steps after a branch becomes readable before the bot acts on it. */
  readonly reaction: number;
  /** Roughly how many steps pass between pauses; 0 for none. */
  readonly pauseEvery: number;
  readonly pauseTicks: number;
}

export const LEVELS: LevelTable<TimberLevel> = {
  1: {
    chopsPerSecond: 5,
    jitter: 0.3,
    reads: 1,
    wrongRate: 0.12,
    reaction: 0,
    pauseEvery: 360,
    pauseTicks: 24,
  },
  2: {
    chopsPerSecond: 7,
    jitter: 0.25,
    reads: 2,
    wrongRate: 0.04,
    reaction: 11,
    pauseEvery: 0,
    pauseTicks: 0,
  },
  3: {
    chopsPerSecond: 9,
    jitter: 0.15,
    reads: 3,
    wrongRate: 0.01,
    reaction: MIN_REACTION_TICKS,
    pauseEvery: 0,
    pauseTicks: 0,
  },
};

const STEPS_PER_SECOND = 60;

/**
 * Bot class E: a scripted chopper. It reads only its own `view`, sends the same `chop` action
 * through the same 15 chops a second cap, and acts on a branch no sooner than its reaction time
 * after the branch became readable. The schedule lives in a closure, so each seat needs its own
 * instance; the runner calls `reset` at the start of every round.
 */
export const createTimberBot = (): Bot<TimberView, ChopAction | null> => {
  let nextAt: number | null = null;
  let nextPause = 0;
  let seenAt = new Map<number, number>();
  const gap = (setting: TimberLevel, rng: Rng): number => {
    const interval = STEPS_PER_SECOND / setting.chopsPerSecond;
    const jittered = interval * (1 + rng.float(-setting.jitter, setting.jitter));
    return Math.max(CHOP_GAP, Math.round(jittered));
  };
  const pauseAt = (now: number, setting: TimberLevel, rng: Rng): number =>
    setting.pauseEvery > 0 ? now + Math.round(setting.pauseEvery * rng.float(0.8, 1.2)) : Infinity;
  /** Notes when each readable segment first showed, keyed by its index in the tree. */
  const observe = (view: TimberView, setting: TimberLevel): void => {
    const base = view.chopped[view.you];
    for (let k = 1; k <= setting.reads; k += 1) {
      if (!seenAt.has(base + k)) seenAt.set(base + k, view.tick);
    }
  };
  const chooseSide = (view: TimberView, setting: TimberLevel, rng: Rng): Side => {
    const danger = view.segments[1];
    const safe = safeSide(danger);
    if (safe === null) return rng.chance(0.5) ? "left" : "right";
    if (rng.chance(setting.wrongRate)) return danger === "left" ? "left" : "right";
    return safe;
  };
  return {
    reset() {
      nextAt = null;
      nextPause = 0;
      seenAt = new Map();
    },
    pick(view: TimberView, rng: Rng, level: BotLevel): ChopAction | null {
      if (view.winner !== null || view.stun > 0) {
        nextAt = null;
        return null;
      }
      const setting = LEVELS[level];
      observe(view, setting);
      if (nextAt === null) {
        nextAt = view.tick + gap(setting, rng);
        nextPause = pauseAt(view.tick, setting, rng);
      }
      if (view.tick < nextAt || !view.ready) return null;
      const head = view.segments[1];
      const sinceSeen = view.tick - (seenAt.get(view.chopped[view.you] + 1) ?? view.tick);
      if (head !== undefined && head !== "none" && sinceSeen < setting.reaction) return null;
      nextAt = view.tick + gap(setting, rng);
      if (setting.pauseEvery > 0 && view.tick >= nextPause) {
        nextAt += setting.pauseTicks;
        nextPause = pauseAt(view.tick, setting, rng);
      }
      return { type: "chop", side: chooseSide(view, setting, rng) };
    },
  };
};
