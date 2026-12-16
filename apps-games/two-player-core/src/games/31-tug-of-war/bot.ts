import type { Rng } from "@web-games/kit";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import type { TugAction, TugView } from "./rules";

/** The cadence of the scripted tapper at one level. Times are fixed steps (60 a second). */
export interface Cadence {
  readonly tapsPerSecond: number;
  /** Roughly how many steps pass between pauses; 0 for none. */
  readonly pauseEvery: number;
  /** A pause lasts between these many steps. */
  readonly pauseMin: number;
  readonly pauseMax: number;
}

export const CADENCES: LevelTable<Cadence> = {
  1: { tapsPerSecond: 4.5, pauseEvery: 180, pauseMin: 18, pauseMax: 48 },
  2: { tapsPerSecond: 6.5, pauseEvery: 300, pauseMin: 8, pauseMax: 18 },
  3: { tapsPerSecond: 8.5, pauseEvery: 0, pauseMin: 0, pauseMax: 0 },
};

/** Each gap between taps is the cadence's interval plus or minus this share, drawn from the bot's rng. */
export const JITTER = 0.25;
const STEPS_PER_SECOND = 60;

/**
 * Bot class E: a scripted tapper. It taps at its own cadence through the same action a player
 * submits (and the same 30 taps a second cap, which it never nears), pauses now and then at the
 * easy and medium levels, and never taps before the pull opens (it is first asked at step 0 and
 * waits one interval). It keeps its schedule in a closure, so each seat needs its own instance;
 * the runner calls `reset` at the start of every pull.
 */
export const createTugBot = (): Bot<TugView, TugAction | null> => {
  let nextTap: number | null = null;
  let nextPause = 0;
  const gap = (level: BotLevel, rng: Rng): number => {
    const interval = STEPS_PER_SECOND / CADENCES[level].tapsPerSecond;
    return Math.max(2, Math.round(interval * (1 + rng.float(-JITTER, JITTER))));
  };
  return {
    reset() {
      nextTap = null;
      nextPause = 0;
    },
    pick(view, rng, level) {
      if (view.winner !== null) return null;
      const cadence = CADENCES[level];
      if (nextTap === null) {
        nextTap = view.tick + gap(level, rng);
        nextPause = view.tick + Math.round(cadence.pauseEvery * rng.float(0.8, 1.2));
      }
      if (view.tick < nextTap || !view.ready) return null;
      nextTap = view.tick + gap(level, rng);
      if (cadence.pauseEvery > 0 && view.tick >= nextPause) {
        nextTap += rng.range(cadence.pauseMin, cadence.pauseMax);
        nextPause = view.tick + Math.round(cadence.pauseEvery * rng.float(0.8, 1.2));
      }
      return { type: "tap" };
    },
  };
};
