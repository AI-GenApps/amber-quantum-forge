import type { Rng } from "@web-games/kit";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import type { SumoAction, SumoView } from "./rules";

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

/** Each gap between taps is the interval plus or minus this share, drawn from the bot's own rng. */
export const JITTER = 0.25;
const STEPS_PER_SECOND = 60;
const MIN_GAP = 2;

/**
 * Bot class E: a scripted tapper. It submits the same `tap` a player does (through the same
 * 30 taps a second cap, which its cadence never nears), lapses now and then at the easy and
 * medium levels, and never taps before the bout opens: it is first asked at step 0 and waits one
 * interval. The schedule lives in a closure, so each seat needs its own instance; the runner calls
 * `reset` at the start of every bout.
 */
export const createSumoBot = (): Bot<SumoView, SumoAction | null> => {
  let nextTap: number | null = null;
  let nextPause = 0;
  const gap = (level: BotLevel, rng: Rng): number => {
    const interval = STEPS_PER_SECOND / CADENCES[level].tapsPerSecond;
    return Math.max(MIN_GAP, Math.round(interval * (1 + rng.float(-JITTER, JITTER))));
  };
  const pauseAt = (now: number, level: BotLevel, rng: Rng): number =>
    now + Math.round(CADENCES[level].pauseEvery * rng.float(0.8, 1.2));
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
        nextPause = pauseAt(view.tick, level, rng);
      }
      if (view.tick < nextTap || !view.ready) return null;
      nextTap = view.tick + gap(level, rng);
      if (cadence.pauseEvery > 0 && view.tick >= nextPause) {
        nextTap += rng.range(cadence.pauseMin, cadence.pauseMax);
        nextPause = pauseAt(view.tick, level, rng);
      }
      return { type: "tap" };
    },
  };
};
