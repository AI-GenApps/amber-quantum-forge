import type { Rng } from "@web-games/kit";
import { MIN_REACTION_TICKS } from "../../bot/reactor";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { TICKS_PER_SECOND } from "./chart";
import { NEAR_TICKS } from "./judge";
import type { BeatView, Lane, TapAction } from "./types";

export interface BeatBotLevel {
  /** Each tap lands within this many ms of the note time, evenly spread. */
  readonly spreadMs: number;
  /** Chance a note is never tapped. */
  readonly skip: number;
  /** Chance per note of an extra tap on a lane with no note near. */
  readonly wrong: number;
  /** Fewest steps between two taps on different lanes. */
  readonly minGapTicks: number;
}

/**
 * Easy lands about 40% Perfects and misses about 1 note in 5, medium about 55% and 6%, hard about
 * 70% and 2% (see the sim test). Easy never double-taps two lanes within 60 ms (4 steps).
 */
export const BEAT_BOT_LEVELS: LevelTable<BeatBotLevel> = {
  1: { spreadMs: 170, skip: 0.03, wrong: 0.08, minGapTicks: 4 },
  2: { spreadMs: 125, skip: 0.06, wrong: 0.02, minGapTicks: 0 },
  3: { spreadMs: 95, skip: 0.02, wrong: 0, minGapTicks: 0 },
};

/** A wrong tap comes this many steps after its note, midway to the next beat. */
const WRONG_AFTER_TICKS = 17;

interface Wrong {
  readonly lane: Lane;
  readonly fireAt: number;
}

/**
 * Scripted reactor (class E) for the beat duel. It sees each note once it scrolls in (1.6 s ahead),
 * plans one tap at the note time plus a random timing error, and sends it as a normal `tap` when the
 * step comes. It reads only its own view: pending notes and whether a pad is locked. Make one per seat.
 */
export const createBeatBot = (
  levels: LevelTable<BeatBotLevel> = BEAT_BOT_LEVELS,
): Bot<BeatView, TapAction | null> => {
  /** note id -> step to tap, or Infinity for a note it lets pass. */
  let plans = new Map<number, number>();
  let wrongs: Wrong[] = [];
  let lastTap = Number.NEGATIVE_INFINITY;
  let lastTick = 0;
  const reset = (): void => {
    plans = new Map();
    wrongs = [];
    lastTap = Number.NEGATIVE_INFINITY;
    lastTick = 0;
  };

  const plan = (view: BeatView, rng: Rng, setting: BeatBotLevel): void => {
    for (const note of view.notes) {
      if (plans.has(note.id)) continue;
      const error = Math.round((rng.float(-1, 1) * setting.spreadMs * TICKS_PER_SECOND) / 1000);
      // Never faster than the 8-step floor after the note scrolls in.
      const fireAt = Math.max(note.at + error, view.tick + MIN_REACTION_TICKS);
      plans.set(note.id, rng.chance(setting.skip) ? Number.POSITIVE_INFINITY : fireAt);
      if (rng.chance(setting.wrong)) {
        wrongs.push({ lane: rng.int(2) as Lane, fireAt: note.at + WRONG_AFTER_TICKS });
      }
    }
  };

  const free = (view: BeatView, lane: Lane): boolean => view.lanes[lane].lockedFor === 0;

  return {
    reset,
    pick(view: BeatView, rng: Rng, level: BotLevel): TapAction | null {
      if (view.result !== null) return null;
      const setting = levels[level];
      if (view.tick < lastTick) reset();
      lastTick = view.tick;
      plan(view, rng, setting);
      if (view.tick - lastTap < setting.minGapTicks) return null;
      let due: { id: number; lane: Lane; at: number } | null = null;
      for (const note of view.notes) {
        const at = plans.get(note.id) ?? Number.POSITIVE_INFINITY;
        if (at > view.tick || !free(view, note.lane)) continue;
        if (due === null || at < (plans.get(due.id) ?? 0)) due = note;
      }
      if (due !== null) {
        plans.set(due.id, Number.POSITIVE_INFINITY);
        lastTap = view.tick;
        return { type: "tap", lane: due.lane };
      }
      const index = wrongs.findIndex(
        (wrong) =>
          wrong.fireAt <= view.tick &&
          free(view, wrong.lane) &&
          !view.notes.some(
            (note) => note.lane === wrong.lane && Math.abs(note.eta) <= NEAR_TICKS + 1,
          ),
      );
      if (index < 0) return null;
      const [wrong] = wrongs.splice(index, 1);
      lastTap = view.tick;
      return { type: "tap", lane: wrong?.lane ?? 0 };
    },
  };
};
