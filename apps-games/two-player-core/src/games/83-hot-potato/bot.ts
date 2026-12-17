import type { Rng } from "@web-games/kit";
import { type ReactionLevel, sampleReactionTicks } from "../../bot/reactor";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { inZoneAfter } from "./meter";
import type { MeterView, PotatoView, ThrowAction } from "./types";

export interface PotatoBotLevel {
  /** How long the bot takes to react once the potato is in its hand. */
  readonly reaction: ReactionLevel;
  /** Timing error around the middle of the zone, in steps (plus or minus). */
  readonly errorTicks: number;
  /** Chance the bot misjudges the sweep and throws off the green zone (a fumble). */
  readonly fumble: number;
}

/** Easy 0.5 s, medium 0.35 s, hard 0.25 s reaction; error 0.18, 0.1 and 0.05 s; 35, 18 and 6% fumbles. */
export const POTATO_BOT_LEVELS: LevelTable<PotatoBotLevel> = {
  1: { reaction: { meanTicks: 30, spreadTicks: 9, lapse: 0 }, errorTicks: 11, fumble: 0.35 },
  2: { reaction: { meanTicks: 21, spreadTicks: 6, lapse: 0 }, errorTicks: 6, fumble: 0.18 },
  3: { reaction: { meanTicks: 15, spreadTicks: 4, lapse: 0 }, errorTicks: 3, fumble: 0.06 },
};

/** Steps from now until the marker next crosses the middle of the zone, going up and going down. */
export const crossings = (meter: MeterView): readonly number[] => {
  const centre = meter.zoneStart + meter.zoneWidth / 2;
  const up = (centre * meter.period) / 2;
  const down = meter.period - up;
  const wrap = (at: number): number =>
    ((Math.round(at - meter.phase) % meter.period) + meter.period) % meter.period;
  const first = [wrap(up), wrap(down)].sort((a, b) => a - b) as [number, number];
  return [first[0], first[1], first[0] + meter.period];
};

/** Half the time the marker spends inside the zone on one sweep, in steps. */
export const halfZoneTicks = (meter: MeterView): number => (meter.zoneWidth * meter.period) / 4;

/** The first crossing, shifted by `offset`, that is still ahead of now. */
const throwDelay = (meter: MeterView, offset: number): number => {
  const at = crossings(meter).find((t) => t + offset >= 0);
  return (at ?? 0) + offset;
};

const asMeter = (view: MeterView) => ({
  period: view.period,
  phase: view.phase,
  zoneStart: view.zoneStart,
  zoneWidth: view.zoneWidth,
});

/** The delay from now to the throw: near the middle of the zone, or off it for a fumble. */
export const planThrow = (meter: MeterView, setting: PotatoBotLevel, rng: Rng): number => {
  const half = halfZoneTicks(meter);
  const inside = Math.max(0, Math.ceil(half) - 1);
  const m = asMeter(meter);
  if (rng.chance(setting.fumble)) {
    const sign = rng.chance(0.5) ? 1 : -1;
    const size = Math.floor(half) + 2 + rng.int(setting.errorTicks + 1);
    for (const s of [sign, -sign]) {
      const delay = throwDelay(meter, s * size);
      if (!inZoneAfter(m, delay)) return delay;
    }
  }
  const error = Math.round(rng.float(-setting.errorTicks, setting.errorTicks));
  const delay = throwDelay(meter, Math.max(-inside, Math.min(inside, error)));
  return inZoneAfter(m, delay) ? delay : throwDelay(meter, 0);
};

/**
 * Scripted reactor bot (class E). Once the potato is in its hand it waits a reaction time, then
 * aims for the middle of the green zone with a timing error and throws through the normal
 * `{ type: "throw" }` action. A fumble starts the wait again. It never sees the fuse and its
 * behaviour does not change as the potato heats up. Make one per seat.
 */
export const createPotatoBot = (
  levels: LevelTable<PotatoBotLevel> = POTATO_BOT_LEVELS,
): Bot<PotatoView, ThrowAction | null> => {
  let startAt: number | null = null;
  let throwAt: number | null = null;
  const clear = (): void => {
    startAt = null;
    throwAt = null;
  };
  return {
    reset: clear,
    pick(view: PotatoView, rng: Rng, level: BotLevel): ThrowAction | null {
      const ready =
        view.meter !== null &&
        view.holder === view.you &&
        view.flight === null &&
        view.locks[view.you] === 0;
      if (!ready || view.meter === null) {
        clear();
        return null;
      }
      const setting = levels[level];
      if (startAt === null) startAt = view.tick + sampleReactionTicks(setting.reaction, rng);
      if (throwAt === null && view.tick >= startAt) {
        throwAt = view.tick + planThrow(view.meter, setting, rng);
      }
      if (throwAt === null || view.tick < throwAt) return null;
      clear();
      return { type: "throw" };
    },
  };
};
