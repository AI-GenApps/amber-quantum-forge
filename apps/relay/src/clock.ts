/// Time source for the scheduler, so tests can drive timers by hand instead of sleeping.

export interface TimerHandle {
  cancel(): void;
}

export interface Clock {
  now(): number;
  /** Runs `fn` once after `delayMs`. */
  setTimer(fn: () => void, delayMs: number): TimerHandle;
}

/** `setTimeout` clamps delays above 2^31-1 ms to 1 ms, so long waits are capped and re-armed by the caller. */
const MAX_TIMER_DELAY_MS = 2_147_000_000;

export const systemClock: Clock = {
  now: () => Date.now(),
  setTimer(fn, delayMs) {
    const handle = setTimeout(fn, Math.min(Math.max(0, delayMs), MAX_TIMER_DELAY_MS));
    return { cancel: () => clearTimeout(handle) };
  },
};
