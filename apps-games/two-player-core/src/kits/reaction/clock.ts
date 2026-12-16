import type { Clock } from "../../loop/clock";

/** Wraps a step counter as a clock, so a core that counts fixed steps can use the scheduler. */
export const tickClock = (getTick: () => number): Clock => ({ now: getTick });
