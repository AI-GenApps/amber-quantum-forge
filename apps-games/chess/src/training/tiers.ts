import type { TrainingTier } from "@web-games/chess-core";

/** Literal keys so the string table can see every use. */
export const TIER_KEYS = {
  easy: "training.tier.easy",
  medium: "training.tier.medium",
  hard: "training.tier.hard",
  expert: "training.tier.expert",
  master: "training.tier.master",
} as const satisfies Record<TrainingTier, string>;
