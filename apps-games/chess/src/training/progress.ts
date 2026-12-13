import {
  addDays,
  advanceProgressive,
  formatDate,
  GENERATOR_VERSION,
  type LocalDate,
  normalizeDailyDate,
  type ProgressiveMove,
  type ProgressiveState,
  parseDate,
  progressiveMove,
  type TrainingTier,
} from "@web-games/chess-core";
import {
  DAILY_HISTORY_DAYS,
  MAX_PENDING,
  type PendingSubmission,
  type ProgressiveSave,
  type TrainingSave,
} from "../save/training-types";

const MAX_DURATION_MS = 24 * 3_600_000;

export const dateKey = (date: LocalDate): string => normalizeDailyDate(formatDate(date)) ?? "";

/** Calendar date of a normalised YYYYMMDD key. */
export const localDateOf = (key: string): LocalDate | null =>
  parseDate(`${key.slice(0, 4)}-${key.slice(4, 6)}-${key.slice(6, 8)}`);

export const progressiveState = (saved: ProgressiveSave): ProgressiveState => ({
  step: saved.step,
  lowStreak: saved.lowStreak,
  rounds: 0,
  highestStep: saved.best,
});

interface ClassicOutcome {
  readonly training: TrainingSave;
  readonly previousBest: number | null;
  readonly newBest: boolean;
}

export const recordClassic = (
  training: TrainingSave,
  tier: TrainingTier,
  accuracy: number,
): ClassicOutcome => {
  const previous = training.classicBest[tier] ?? null;
  const newBest = previous === null || accuracy > previous;
  if (!newBest) return { training, previousBest: previous, newBest };
  return {
    training: { ...training, classicBest: { ...training.classicBest, [tier]: accuracy } },
    previousBest: previous,
    newBest,
  };
};

interface ProgressiveOutcome {
  readonly training: TrainingSave;
  readonly move: ProgressiveMove;
  /** Step (0-based) the next round starts at. */
  readonly step: number;
}

export const recordProgressive = (training: TrainingSave, accuracy: number): ProgressiveOutcome => {
  const before = progressiveState(training.progressive);
  const move = progressiveMove(before, accuracy);
  const after = advanceProgressive(before, accuracy);
  return {
    move,
    step: after.step,
    training: {
      ...training,
      progressive: {
        step: after.step,
        best: Math.max(training.progressive.best, after.highestStep),
        lowStreak: after.lowStreak,
      },
    },
  };
};

/** Consecutive days played that are still alive today (a missed day resets the count). */
export const liveStreak = (daily: TrainingSave["daily"], today: LocalDate): number => {
  const { lastPlayedDate } = daily;
  if (lastPlayedDate === null) return 0;
  const alive = lastPlayedDate === dateKey(today) || lastPlayedDate === dateKey(addDays(today, -1));
  return alive ? daily.streak : 0;
};

export const dailyDone = (daily: TrainingSave["daily"], today: LocalDate) =>
  daily.results[dateKey(today)] ?? null;

interface DailyAttempt {
  readonly date: LocalDate;
  readonly accuracy: number;
  readonly durationMs: number;
  readonly placement: string;
}

interface DailyOutcome {
  readonly training: TrainingSave;
  readonly scored: boolean;
  readonly streak: number;
}

/** The first finished attempt of a date counts; later ones change nothing. */
export const recordDaily = (training: TrainingSave, attempt: DailyAttempt): DailyOutcome => {
  const { daily } = training;
  const key = dateKey(attempt.date);
  if (daily.results[key] !== undefined) {
    return { training, scored: false, streak: liveStreak(daily, attempt.date) };
  }
  const continued = daily.lastPlayedDate === dateKey(addDays(attempt.date, -1));
  const streak = continued ? daily.streak + 1 : 1;
  const durationMs = Math.max(0, Math.min(Math.round(attempt.durationMs), MAX_DURATION_MS));
  const merged = { ...daily.results, [key]: { accuracy: attempt.accuracy, durationMs } };
  const kept = Object.keys(merged).sort().slice(-DAILY_HISTORY_DAYS);
  const submission: PendingSubmission = {
    date: key,
    placement: attempt.placement,
    durationMs,
    generatorVersion: GENERATOR_VERSION,
  };
  return {
    scored: true,
    streak,
    training: {
      ...training,
      daily: {
        lastPlayedDate: key,
        streak,
        results: Object.fromEntries(kept.map((date) => [date, merged[date]])) as typeof merged,
        pendingSubmissions: [
          ...daily.pendingSubmissions.filter((entry) => entry.date !== key),
          submission,
        ].slice(-MAX_PENDING),
      },
    },
  };
};
