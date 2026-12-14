import type { Rng } from "@web-games/kit";
import { sampleReactionTicks } from "../../bot/reactor";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { FLAP_SPEED, GRAVITY, MAX_FALL_SPEED } from "./rules";
import type { FlapAction, SpikeView, Wave } from "./types";
import {
  BASE_SPIKE,
  BIRD_RADIUS,
  SKY_HEIGHT,
  TELEGRAPH_TICKS,
  TICKS_PER_SECOND,
  waveDepth,
} from "./waves";

export interface SpikeBotLevel {
  /** The bot aims at the safe band's centre plus or minus this many pt. */
  readonly wobble: number;
  /** Steps between a telegraph starting and the bot acting on it: mean and spread. */
  readonly reactMean: number;
  readonly reactSpread: number;
  /** Chance per second of a mistimed extra flap. */
  readonly mistimed: number;
  /** Whether it checks that a flap (or not flapping) clears the spikes it knows about. */
  readonly foresight: boolean;
}

/** Easy reacts after 0.6 s, medium 0.3 s, hard 0.15 s (never under the 8-step floor). */
export const SPIKE_BOT_LEVELS: LevelTable<SpikeBotLevel> = {
  1: { wobble: 40, reactMean: 36, reactSpread: 8, mistimed: 0.06, foresight: false },
  2: { wobble: 20, reactMean: 18, reactSpread: 4, mistimed: 0.02, foresight: true },
  3: { wobble: 8, reactMean: 9, reactSpread: 1, mistimed: 0, foresight: true },
};

/** How far ahead (steps) the bot looks at the waves it knows about when it picks a target height. */
export const LOOKAHEAD_TICKS = 48;
/** Steps the bot simulates a flap when it checks it clears the spikes: a whole hop, up and back down. */
export const FORESIGHT_TICKS = 45;
/** Steps it looks ahead for the floor, and for the ceiling when it does not flap: short, because it can still flap a moment later. */
export const IDLE_FORESIGHT_TICKS = 12;
/** Steps between new wobble draws. */
const WOBBLE_EVERY = 30;
/** A flap lifts the bird about 60 pt, so aiming 30 pt below the band centre keeps the hop centred. */
const HOP_OFFSET = 30;
const SAMPLE_STEP = 8;

interface Strips {
  readonly top: number[];
  readonly bottom: number[];
}

/** Spike depth per step ahead (index 0 is now) from the waves the bot counts as known. */
const strips = (view: SpikeView, known: readonly Wave[], ticks: number): Strips => {
  const top = Array.from({ length: ticks + 1 }, () => BASE_SPIKE);
  const bottom = [...top];
  top[0] = view.ceiling;
  bottom[0] = view.floor;
  for (const wave of known) {
    const list = wave.side === "top" ? top : bottom;
    for (let k = 1; k <= ticks; k += 1) {
      list[k] = Math.max(list[k] ?? BASE_SPIKE, waveDepth(wave, view.tick + k));
    }
  }
  return { top, bottom };
};

/**
 * Flies the bird with the real physics (flapping now or not) and reports whether it stays clear:
 * of the ceiling for a whole hop, of the floor only for a few steps, since it can flap again later.
 */
const staysClear = (view: SpikeView, flap: boolean, ahead: Strips): boolean => {
  const ceilingTicks = flap ? FORESIGHT_TICKS : IDLE_FORESIGHT_TICKS;
  let { y } = view;
  let vy = flap ? FLAP_SPEED : view.vy;
  for (let k = 1; k <= ceilingTicks; k += 1) {
    vy = Math.min(vy + GRAVITY / TICKS_PER_SECOND, MAX_FALL_SPEED);
    y += vy / TICKS_PER_SECOND;
    if (y - BIRD_RADIUS <= (ahead.top[k] ?? BASE_SPIKE)) return false;
    if (
      k <= IDLE_FORESIGHT_TICKS &&
      y + BIRD_RADIUS >= SKY_HEIGHT - (ahead.bottom[k] ?? BASE_SPIKE)
    )
      return false;
  }
  return true;
};

/**
 * Scripted reactor (class E) for the flap duel. It only counts a wave once its reaction time since
 * the telegraph start has passed (a wave that is already extended is plainly visible), then aims for
 * the centre of the safe band between the deepest spikes it expects within the look-ahead, and flaps
 * whenever the bird sinks below that line. Medium and hard also simulate the flap against the spikes
 * they know, and skip a flap that would hit the ceiling. Everything goes through the normal `flap`
 * action and the bot's own view. Make one per seat.
 */
export const createSpikeBot = (
  levels: LevelTable<SpikeBotLevel> = SPIKE_BOT_LEVELS,
): Bot<SpikeView, FlapAction | null> => {
  /** wave id -> step from which the bot treats the wave as known. */
  const knownAt = new Map<number, number>();
  let wobble = 0;
  let wobbleAt = Number.NEGATIVE_INFINITY;
  let lastTick = 0;
  const reset = (): void => {
    knownAt.clear();
    wobble = 0;
    wobbleAt = Number.NEGATIVE_INFINITY;
    lastTick = 0;
  };
  return {
    reset,
    pick(view: SpikeView, rng: Rng, level: BotLevel): FlapAction | null {
      if (!view.alive || view.result !== null) return null;
      const setting = levels[level];
      const now = view.tick;
      if (now < lastTick) reset();
      lastTick = now;
      for (const wave of view.waves) {
        if (knownAt.has(wave.id)) continue;
        const react = sampleReactionTicks(
          { meanTicks: setting.reactMean, spreadTicks: setting.reactSpread, lapse: 0 },
          rng,
        );
        // An extended strip is plainly visible, so the reaction time never outlasts the telegraph.
        knownAt.set(wave.id, wave.start + Math.min(react, TELEGRAPH_TICKS));
      }
      if (now - wobbleAt >= WOBBLE_EVERY) {
        wobble = rng.float(-setting.wobble, setting.wobble);
        wobbleAt = now;
      }
      const known = view.waves.filter((wave) => (knownAt.get(wave.id) ?? Infinity) <= now);
      let ceiling = view.ceiling;
      let floor = view.floor;
      for (const wave of known) {
        for (let ahead = 0; ahead <= LOOKAHEAD_TICKS; ahead += SAMPLE_STEP) {
          const depth = waveDepth(wave, now + ahead);
          if (wave.side === "top") ceiling = Math.max(ceiling, depth);
          else floor = Math.max(floor, depth);
        }
      }
      const low = ceiling + BIRD_RADIUS;
      const high = SKY_HEIGHT - floor - BIRD_RADIUS;
      const target = (low + high) / 2 + HOP_OFFSET + wobble;
      const want = view.y >= target && view.vy >= 0;
      if (setting.foresight) {
        const ahead = strips(view, known, FORESIGHT_TICKS);
        const flapOk = staysClear(view, true, ahead);
        if (flapOk && (want || !staysClear(view, false, ahead))) return { type: "flap" };
        if (!flapOk && !staysClear(view, false, ahead)) return want ? { type: "flap" } : null;
      } else if (want) {
        return { type: "flap" };
      }
      return rng.chance(setting.mistimed / TICKS_PER_SECOND) ? { type: "flap" } : null;
    },
  };
};
