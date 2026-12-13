import {
  GENERATOR_VERSION,
  isPlacement,
  normalizeDailyDate,
  PERSONA_IDS,
  type PersonaId,
  PROGRESSIVE_STEPS,
  TRAINING_TIERS,
  type TrainingTier,
} from "@web-games/chess-core";
import { type Crowns, crownFromRank, crownRank, NO_CROWNS } from "../game/crowns";
import { asObject, readInt } from "./fields";
import {
  type ClassicBest,
  DAILY_HISTORY_DAYS,
  type DailyTrainingSave,
  defaultTraining,
  MAX_PENDING,
  type PendingSubmission,
  type ProgressiveSave,
  type TrainingSave,
} from "./training-types";

const MAX_DURATION_MS = 24 * 3_600_000;
const LAST_STEP = PROGRESSIVE_STEPS.length - 1;

export type CrownsByBot = Partial<Record<PersonaId, Crowns>>;

/** Best award per bot; entries without a crown are dropped. */
export const readCrowns = (value: unknown): CrownsByBot => {
  const input = asObject(value);
  const out: Partial<Record<PersonaId, Crowns>> = {};
  for (const id of PERSONA_IDS) {
    const item = asObject(input[id]);
    const tier = item.tier;
    if (tier !== "platinum" && tier !== "gold") continue;
    const gold = tier === "gold" ? readInt(item.gold, 0, 0, 3) : 0;
    const crowns = crownFromRank(crownRank({ tier, gold: gold as Crowns["gold"] }));
    if (crowns !== NO_CROWNS) out[id] = crowns;
  }
  return out;
};

const readClassic = (value: unknown): ClassicBest => {
  const input = asObject(value);
  const out: Partial<Record<TrainingTier, number>> = {};
  for (const { tier } of TRAINING_TIERS) {
    const best = readInt(input[tier], -1, 0, 100);
    if (best >= 0) out[tier] = best;
  }
  return out;
};

const readProgressive = (value: unknown): ProgressiveSave => {
  const input = asObject(value);
  const step = readInt(input.step, 0, 0, LAST_STEP);
  return {
    step,
    best: Math.max(step, readInt(input.best, 0, 0, LAST_STEP)),
    lowStreak: readInt(input.lowStreak, 0, 0, 100),
  };
};

const readDate = (value: unknown): string | null =>
  typeof value === "string" ? normalizeDailyDate(value) : null;

const readPending = (value: unknown): PendingSubmission[] => {
  if (!Array.isArray(value)) return [];
  const byDate = new Map<string, PendingSubmission>();
  for (const raw of value) {
    const item = asObject(raw);
    const date = readDate(item.date);
    const { placement } = item;
    if (date === null || typeof placement !== "string" || !isPlacement(placement)) continue;
    if (byDate.has(date)) continue;
    byDate.set(date, {
      date,
      placement,
      durationMs: readInt(item.durationMs, 0, 0, MAX_DURATION_MS),
      generatorVersion: readInt(item.generatorVersion, GENERATOR_VERSION, 1, 1_000_000),
    });
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(-MAX_PENDING);
};

const readDaily = (value: unknown): DailyTrainingSave => {
  const input = asObject(value);
  const results: Record<string, { accuracy: number; durationMs: number }> = {};
  for (const [key, raw] of Object.entries(asObject(input.results))) {
    const date = readDate(key);
    if (date === null) continue;
    const item = asObject(raw);
    results[date] = {
      accuracy: readInt(item.accuracy, 0, 0, 100),
      durationMs: readInt(item.durationMs, 0, 0, MAX_DURATION_MS),
    };
  }
  const kept = Object.keys(results).sort().slice(-DAILY_HISTORY_DAYS);
  const lastPlayedDate = readDate(input.lastPlayedDate);
  return {
    lastPlayedDate,
    results: Object.fromEntries(
      kept.map((date) => [date, results[date]]),
    ) as DailyTrainingSave["results"],
    streak: lastPlayedDate === null ? 0 : readInt(input.streak, 0, 0, 100_000),
    pendingSubmissions: readPending(input.pendingSubmissions),
  };
};

export const readTraining = (value: unknown): TrainingSave => {
  const input = asObject(value);
  const fresh = defaultTraining();
  return {
    classicBest: readClassic(input.classicBest),
    progressive: readProgressive(input.progressive ?? fresh.progressive),
    daily: readDaily(input.daily),
  };
};
