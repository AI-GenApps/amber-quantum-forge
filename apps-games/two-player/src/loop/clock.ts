import type { Clock } from "@web-games/two-player-core";

/** The real clock: milliseconds from a monotonic source. */
export const systemClock: Clock = { now: () => performance.now() };
