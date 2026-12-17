import type { MatchTicket, RatingWindowPolicy } from "./types";

/** Chess quick match: 100, +50 every 5 s, capped at 1000. */
export const DEFAULT_RATING_WINDOW: RatingWindowPolicy = {
  base: 100,
  step: 50,
  stepMs: 5_000,
  max: 1_000,
};

/** Unrated queues (Ludo free play): every rating matches immediately. */
export const NO_RATING_WINDOW: RatingWindowPolicy = {
  base: Number.POSITIVE_INFINITY,
  step: 0,
  stepMs: 1,
  max: Number.POSITIVE_INFINITY,
};

function assertValidWindowPolicy(policy: RatingWindowPolicy): void {
  if (!(policy.stepMs > 0)) {
    throw new RangeError(`rating window: stepMs must be > 0, got ${policy.stepMs}`);
  }
  if (!(policy.step >= 0)) {
    throw new RangeError(`rating window: step must be >= 0, got ${policy.step}`);
  }
  if (!(policy.base >= 0) || !(policy.max >= policy.base)) {
    throw new RangeError(
      `rating window: need 0 <= base <= max, got base ${policy.base}, max ${policy.max}`,
    );
  }
}

/** The allowed rating difference after `waitedMs` in the queue. */
export function ratingWindow(policy: RatingWindowPolicy, waitedMs: number): number {
  assertValidWindowPolicy(policy);
  const waited = Math.max(0, waitedMs);
  const steps = Math.floor(waited / policy.stepMs);
  return Math.min(policy.max, policy.base + steps * policy.step);
}

/** The window a ticket has earned by `nowMs`. */
export function ticketWindow(
  ticket: Pick<MatchTicket, "createdAtMs">,
  policy: RatingWindowPolicy,
  nowMs: number,
): number {
  return ratingWindow(policy, nowMs - ticket.createdAtMs);
}

/** Two tickets are compatible when the rating gap fits the larger of their windows. */
export function ratingsCompatible(
  a: Pick<MatchTicket, "rating" | "createdAtMs">,
  b: Pick<MatchTicket, "rating" | "createdAtMs">,
  policy: RatingWindowPolicy,
  nowMs: number,
): boolean {
  const window = Math.max(ticketWindow(a, policy, nowMs), ticketWindow(b, policy, nowMs));
  return Math.abs(a.rating - b.rating) <= window;
}
