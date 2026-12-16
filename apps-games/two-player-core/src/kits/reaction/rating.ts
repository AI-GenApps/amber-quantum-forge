/** How quick a reaction was, in milliseconds. For the result screen only; games do not depend on it. */
export type ReactionRating = "lightning" | "sharp" | "steady" | "slow";

export const RATING_LIMITS = { lightning: 200, sharp: 280, steady: 400 } as const;

export const rateReaction = (ms: number): ReactionRating =>
  ms < RATING_LIMITS.lightning
    ? "lightning"
    : ms < RATING_LIMITS.sharp
      ? "sharp"
      : ms < RATING_LIMITS.steady
        ? "steady"
        : "slow";

/** "243 ms" for a result line. */
export const formatReaction = (ms: number): string => `${Math.round(ms)} ms`;

/** Converts fixed steps (60 per second) to milliseconds for display. */
export const ticksToMs = (ticks: number, ticksPerSecond = 60): number =>
  (ticks * 1000) / ticksPerSecond;

/** Converts milliseconds to the nearest whole number of fixed steps. */
export const msToTicks = (ms: number, ticksPerSecond = 60): number =>
  Math.round((ms * ticksPerSecond) / 1000);
