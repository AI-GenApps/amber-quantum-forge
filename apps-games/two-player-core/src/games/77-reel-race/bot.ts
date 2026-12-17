import type { Rng } from "@web-games/kit";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { type Cast, castOptions } from "./plan";
import type { ReelView, TapAction } from "./types";

export interface Skill {
  /** The aiming error, plus or minus this many degrees. */
  readonly errorDegrees: number;
  /** Chance that it does not check for a jellyfish on the line. */
  readonly jellyBlind: number;
  /** Takes the nearest fish (true) or the best catch per second (false). */
  readonly nearest: boolean;
  readonly tapsPerSecond: number;
  /** Each gap between reel taps varies by this share. */
  readonly jitter: number;
  /** A pause of `pauseTicks` every `pauseEvery` steps while reeling; 0 for none. */
  readonly pauseEvery: number;
  readonly pauseTicks: number;
}

export const SKILLS: LevelTable<Skill> = {
  1: {
    errorDegrees: 12,
    jellyBlind: 1 / 6,
    nearest: true,
    tapsPerSecond: 4,
    jitter: 0.25,
    pauseEvery: 300,
    pauseTicks: 30,
  },
  2: {
    errorDegrees: 6,
    jellyBlind: 1 / 15,
    nearest: false,
    tapsPerSecond: 6.5,
    jitter: 0.2,
    pauseEvery: 0,
    pauseTicks: 0,
  },
  3: {
    errorDegrees: 3,
    jellyBlind: 0,
    nearest: false,
    tapsPerSecond: 8.5,
    jitter: 0.1,
    pauseEvery: 0,
    pauseTicks: 0,
  },
};

/** Steps to wait for a new plan when no cast would catch anything. */
const RETRY_TICKS = 12;
const BIG_BONUS = 1.3;
const MIN_GAP = 2;

/** How good a catch is: points per second of flight and reeling at this level's cadence. */
const rate = (cast: Cast, skill: Skill): number => {
  const seconds = cast.flight / 60 + cast.need / skill.tapsPerSecond;
  return (cast.big ? 2 * BIG_BONUS : 1) / seconds;
};

/** The cast to make, or null when none would catch a fish (or all would meet a jellyfish first). */
export const chooseCast = (view: ReelView, skill: Skill, rng: Rng): Cast | null => {
  const bias = (rng.float(-skill.errorDegrees, skill.errorDegrees) * Math.PI) / 180;
  const blind = rng.chance(skill.jellyBlind);
  let best: Cast | null = null;
  let bestValue = Number.NEGATIVE_INFINITY;
  for (const cast of castOptions(
    view,
    bias,
    blind,
    Math.tan((skill.errorDegrees * Math.PI) / 180),
  )) {
    if (cast.meets === "jelly") continue;
    const value = skill.nearest ? -cast.flight : rate(cast, skill);
    if (value > bestValue) {
      best = cast;
      bestValue = value;
    }
  }
  return best;
};

/**
 * Bot class E: a scripted caster and reeler. In the aim phase it plans a release step whose line
 * meets a fish (and, at the upper levels, no jellyfish), taps then, and reels at a fixed cadence.
 * It reads only its own pond and acts through the same `tap` a player uses.
 */
export const createReelBot = (): Bot<ReelView, TapAction | null> => {
  let fireAt: number | null = null;
  let planAt = 0;
  let nextPull: number | null = null;
  let nextPause = 0;
  const gap = (skill: Skill, rng: Rng): number =>
    Math.max(
      MIN_GAP,
      Math.round((60 / skill.tapsPerSecond) * (1 + rng.float(-skill.jitter, skill.jitter))),
    );
  return {
    reset() {
      fireAt = null;
      planAt = 0;
      nextPull = null;
    },
    pick(view: ReelView, rng: Rng, level: BotLevel) {
      const skill = SKILLS[level];
      const phase = view.hook.phase;
      if (phase !== "reel") nextPull = null;
      if (phase !== "aim") fireAt = null;
      if (view.result !== null || !view.ready) return null;
      if (phase === "reel") {
        if (nextPull === null) {
          nextPull = view.tick + gap(skill, rng);
          nextPause = view.tick + Math.round(skill.pauseEvery * rng.float(0.8, 1.2));
        }
        if (view.tick < nextPull) return null;
        nextPull = view.tick + gap(skill, rng);
        if (skill.pauseEvery > 0 && view.tick >= nextPause) {
          nextPull += skill.pauseTicks;
          nextPause = view.tick + Math.round(skill.pauseEvery * rng.float(0.8, 1.2));
        }
        return { type: "tap" };
      }
      if (phase !== "aim") return null;
      if (fireAt === null) {
        if (view.tick < planAt) return null;
        const cast = chooseCast(view, skill, rng);
        if (cast === null) {
          planAt = view.tick + RETRY_TICKS;
          return null;
        }
        fireAt = view.tick + cast.k;
      }
      if (view.tick < fireAt) return null;
      fireAt = null;
      return { type: "tap" };
    },
  };
};
