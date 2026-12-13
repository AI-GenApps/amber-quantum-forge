export const GENERATOR_VERSION = 1;

export type TrainingTier = "easy" | "medium" | "hard" | "expert" | "master";

export interface TierConfig {
  readonly tier: TrainingTier;
  readonly minPieces: number;
  readonly maxPieces: number;
  readonly studySeconds: number;
}

export const TRAINING_TIERS: readonly TierConfig[] = [
  { tier: "easy", minPieces: 4, maxPieces: 6, studySeconds: 15 },
  { tier: "medium", minPieces: 7, maxPieces: 10, studySeconds: 12 },
  { tier: "hard", minPieces: 11, maxPieces: 16, studySeconds: 10 },
  { tier: "expert", minPieces: 17, maxPieces: 24, studySeconds: 10 },
  { tier: "master", minPieces: 25, maxPieces: 32, studySeconds: 8 },
];

export const DAILY_TIER: TrainingTier = "hard";

export const MIN_PIECES = 4;
export const MAX_PIECES = 32;

export const tierConfig = (tier: TrainingTier): TierConfig => {
  const found = TRAINING_TIERS.find((entry) => entry.tier === tier);
  if (!found) throw new RangeError(`unknown training tier ${String(tier)}`);
  return found;
};

export const isTrainingTier = (value: unknown): value is TrainingTier =>
  TRAINING_TIERS.some((entry) => entry.tier === value);
