import type { Rng } from "@web-games/kit";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { LIVE_STEPS, type PalmAction, type PalmView } from "./types";

/** Bins of the timing histogram: six, half a second (30 steps) wide, covering the 3 s span. */
export const BIN_STEPS = 30;
export const BINS = LIVE_STEPS / BIN_STEPS;

export interface PalmLevel {
  /** Weight kept per exchange by older observations of the human (1 means keep all). */
  readonly decay: number;
  /** Chance to ignore the model and pick a uniformly random time. */
  readonly random: number;
  /** Jitter, in steps, around the predicted dodge time. */
  readonly jitter: number;
}

export const LEVELS: LevelTable<PalmLevel> = {
  1: { decay: 0, random: 1, jitter: 0 },
  2: { decay: 0.8, random: 0.15, jitter: 9 },
  3: { decay: 0.9, random: 0.05, jitter: 6 },
};

/** The slap span the easy bot draws from (0.6 to 2.9 s) and the dodge span (0.5 to 2.9 s). */
const SLAP_RANGE = [36, 174] as const;
const DODGE_RANGE = [30, 174] as const;
/** Easy bot: share of exchanges in which it freezes and never dodges. */
export const EASY_FREEZE = 0.4;
/** Hard bot: share of exchanges in which it slaps in the last 0.2 s of the span (the bluff). */
export const BLUFF = 0.2;
const BLUFF_RANGE = [LIVE_STEPS - 12, LIVE_STEPS - 1] as const;
/** The hard bot dodges slightly after the predicted slap so the hand is away when it lands. */
const LEAD = 2;

const binOf = (t: number): number => Math.min(BINS - 1, Math.floor(t / BIN_STEPS));
const clampStep = (t: number): number => Math.max(0, Math.min(LIVE_STEPS - 1, Math.round(t)));

/** What the bot remembers of the human: when they slapped (as attacker) and dodged (as defender). */
export interface Memory {
  readonly slaps: number[];
  readonly dodges: number[];
}

/** Weight of each observation, newest last: `decay` to the power of its age in exchanges. */
const weights = (times: readonly number[], decay: number): number[] =>
  times.map((_, i) => decay ** (times.length - 1 - i));

const binWeights = (times: readonly number[], decay: number): number[] => {
  const bins: number[] = Array.from({ length: BINS }, () => 0);
  const w = weights(times, decay);
  times.forEach((t, i) => {
    bins[binOf(t)] = (bins[binOf(t)] ?? 0) + (w[i] ?? 0);
  });
  return bins;
};

const uniform = (range: readonly [number, number], rng: Rng): number =>
  rng.range(range[0], range[1]);

/** The slap time: the bin the human dodged in least, then a uniform time inside it. */
const attackTime = (level: BotLevel, memory: Memory, rng: Rng): number => {
  const setting = LEVELS[level];
  if (level === 3 && rng.chance(BLUFF)) return uniform(BLUFF_RANGE, rng);
  if (level === 1 || rng.chance(setting.random)) return uniform(SLAP_RANGE, rng);
  const bins = binWeights(memory.dodges, setting.decay);
  const least = Math.min(...bins);
  const bin = rng.pick(bins.flatMap((w, i) => (w === least ? [i] : [])));
  return clampStep(bin * BIN_STEPS + rng.range(0, BIN_STEPS - 1));
};

/** The dodge time, or null when the bot freezes and never dodges. */
const dodgeTime = (level: BotLevel, memory: Memory, rng: Rng): number | null => {
  const setting = LEVELS[level];
  if (level === 1) return rng.chance(EASY_FREEZE) ? null : uniform(DODGE_RANGE, rng);
  if (memory.slaps.length === 0 || rng.chance(setting.random)) return uniform(DODGE_RANGE, rng);
  const jitter = rng.range(-setting.jitter, setting.jitter);
  if (level === 2) {
    const bins = binWeights(memory.slaps, setting.decay);
    const most = Math.max(...bins);
    const bin = rng.pick(bins.flatMap((w, i) => (w === most ? [i] : [])));
    return clampStep(bin * BIN_STEPS + BIN_STEPS / 2 + jitter);
  }
  const w = weights(memory.slaps, setting.decay);
  const total = w.reduce((sum, x) => sum + x, 0);
  const mean = memory.slaps.reduce((sum, t, i) => sum + t * (w[i] ?? 0), 0) / total;
  return clampStep(mean + LEAD + jitter);
};

/**
 * Bot class M: a timing model. It keeps the human's slap times (when it defends) and dodge times
 * (when it attacks), fixes its own tap time at the ready beat and taps through the same action a
 * player has. It never looks at a slap already in flight, so it can only anticipate. Each seat
 * needs its own instance; the runner calls `reset` at the start of every game.
 */
export const createPalmBot = (): Bot<PalmView, PalmAction | null> => {
  let memory: Memory = { slaps: [], dodges: [] };
  let exchange = 0;
  let plan: number | null = null;
  let planned = false;
  let noted = false;
  const note = (view: PalmView): void => {
    if (noted) return;
    const seen = view.role === "defender" ? view.slapAt : view.dodgeAt;
    if (seen === null) return;
    noted = true;
    if (view.role === "defender") memory = { ...memory, slaps: [...memory.slaps, seen] };
    else memory = { ...memory, dodges: [...memory.dodges, seen] };
  };
  return {
    reset() {
      memory = { slaps: [], dodges: [] };
      exchange = 0;
      plan = null;
      planned = false;
      noted = false;
    },
    pick(view, rng, level) {
      if (view.winner !== null) return null;
      if (view.exchange !== exchange) {
        exchange = view.exchange;
        planned = false;
        noted = false;
      }
      note(view);
      if (!planned) {
        planned = true;
        plan =
          view.role === "attacker" ? attackTime(level, memory, rng) : dodgeTime(level, memory, rng);
      }
      if (view.phase !== "live" || !view.canAct || plan === null || view.t < plan) return null;
      return { type: "tap" };
    },
  };
};
