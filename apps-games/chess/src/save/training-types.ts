import type { TrainingTier } from "@web-games/chess-core";

export const DAILY_HISTORY_DAYS = 30;
export const MAX_PENDING = 30;

/** Best accuracy (0-100) per Classic tier; a tier never played has no entry. */
export type ClassicBest = Partial<Record<TrainingTier, number>>;

export interface ProgressiveSave {
  /** Step the next round starts at (0-based). */
  readonly step: number;
  /** Highest step reached so far (0-based). */
  readonly best: number;
  /** Rounds in a row below the demotion line. */
  readonly lowStreak: number;
}

export interface DailyTrainingResult {
  readonly accuracy: number;
  readonly durationMs: number;
}

/** A scored Daily attempt waiting to be sent to the leaderboard (offline queue). */
export interface PendingSubmission {
  /** Normalised YYYYMMDD. */
  readonly date: string;
  readonly placement: string;
  readonly durationMs: number;
  readonly generatorVersion: number;
}

export interface DailyTrainingSave {
  /** Normalised YYYYMMDD, or null before the first Daily. */
  readonly lastPlayedDate: string | null;
  /** Newest 30 days, keyed by normalised YYYYMMDD. */
  readonly results: Readonly<Record<string, DailyTrainingResult>>;
  /** Consecutive days played, ending at lastPlayedDate. */
  readonly streak: number;
  readonly pendingSubmissions: readonly PendingSubmission[];
}

export interface TrainingSave {
  readonly classicBest: ClassicBest;
  readonly progressive: ProgressiveSave;
  readonly daily: DailyTrainingSave;
}

export const defaultTraining = (): TrainingSave => ({
  classicBest: {},
  progressive: { step: 0, best: 0, lowStreak: 0 },
  daily: { lastPlayedDate: null, results: {}, streak: 0, pendingSubmissions: [] },
});
