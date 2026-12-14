import type { Rng } from "@web-games/kit";
import { MIN_REACTION_TICKS } from "../../bot/reactor";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import type { FlipAction, FlipView } from "./types";
import { FLIP_TICKS, TICKS_PER_SECOND, VIEW_ZONES } from "./zones";

export interface FlipBotLevel {
  /** Steps between a zone coming into view and the bot acting on it. */
  readonly reactTicks: number;
  /** How many of the nearest zones in view it reads. */
  readonly zonesRead: number;
  /** It flips this many pt before the last moment a flip still lands in time. */
  readonly margin: number;
  /** Chance per zone of reacting too late: the flip comes after the hit. */
  readonly late: number;
  /** Chance per zone of an extra flip for no reason. */
  readonly spurious: number;
}

/** Easy reads 0.35 s after sight, medium 0.2 s, hard 0.12 s (never under the 8-step floor). */
export const FLIP_BOT_LEVELS: LevelTable<FlipBotLevel> = {
  1: { reactTicks: 21, zonesRead: 3, margin: 60, late: 0.12, spurious: 0.04 },
  2: { reactTicks: 12, zonesRead: VIEW_ZONES, margin: 30, late: 0.04, spurious: 0 },
  3: { reactTicks: 7, zonesRead: VIEW_ZONES, margin: 10, late: 0.01, spurious: 0 },
};

/** Speed grows 6% every 10 s; the bot plans the flight with a little extra. */
const FLIGHT_SLACK = 1.06;

interface Plan {
  /** Step the zone first came into view. */
  readonly seen: number;
  /** True when it reacts too late for this zone: it never flips in time, so the zone hits it. */
  readonly late: boolean;
}

/**
 * Scripted reactor (class E) for the flip runner. The cue is the next zone on the wall it clings to:
 * it waits its reaction time after the zone came into view (never under 8 steps), then flips so
 * that it lands just before the zone, with a level-dependent margin; now and then it is too late and the zone hits it.
 * Easy also flips for no reason sometimes. It reads only its own view and sends the normal `flip`.
 * Make one per seat.
 */
export const createFlipBot = (
  levels: LevelTable<FlipBotLevel> = FLIP_BOT_LEVELS,
): Bot<FlipView, FlipAction | null> => {
  let plans = new Map<number, Plan>();
  let spuriousAt: number | null = null;
  let lastTick = 0;
  const reset = (): void => {
    plans = new Map();
    spuriousAt = null;
    lastTick = 0;
  };
  return {
    reset,
    pick(view: FlipView, rng: Rng, level: BotLevel): FlipAction | null {
      if (!view.alive || view.result !== null) return null;
      const setting = levels[level];
      if (view.tick < lastTick) reset();
      lastTick = view.tick;
      const read = view.zones.slice(0, setting.zonesRead);
      for (const zone of read) {
        if (plans.has(zone.id)) continue;
        plans.set(zone.id, { seen: view.tick, late: rng.chance(setting.late) });
        if (rng.chance(setting.spurious)) spuriousAt = view.tick + rng.range(5, 40);
      }
      if (!view.canFlip) return null;
      if (spuriousAt !== null && view.tick >= spuriousAt) {
        spuriousAt = null;
        return { type: "flip" };
      }
      const cue = read.find((zone) => zone.wall === view.wall);
      const plan = cue === undefined ? undefined : plans.get(cue.id);
      if (cue === undefined || plan === undefined) return null;
      if (view.tick < plan.seen + Math.max(setting.reactTicks, MIN_REACTION_TICKS)) return null;
      if (plan.late) return null;
      const flight = (view.speed * FLIP_TICKS * FLIGHT_SLACK) / TICKS_PER_SECOND;
      return cue.ahead <= flight + setting.margin ? { type: "flip" } : null;
    },
  };
};
