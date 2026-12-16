/** Game logic always advances in steps of this many milliseconds (60 Hz). */
export const FIXED_STEP_MS = 1000 / 60;

/** A long frame (tab in the background, debugger) never replays more than this many steps. */
export const MAX_STEPS_PER_FRAME = 5;

export interface Stepper {
  /** Adds elapsed wall time and returns how many fixed steps to run now. */
  advance(elapsedMs: number): number;
  /** Fraction of the next step already elapsed, 0 up to 1, for render interpolation. */
  alpha(): number;
  reset(): void;
}

export const createStepper = (
  stepMs: number = FIXED_STEP_MS,
  maxSteps: number = MAX_STEPS_PER_FRAME,
): Stepper => {
  if (!(stepMs > 0)) throw new Error(`createStepper: stepMs must be positive, got ${stepMs}`);
  if (!(maxSteps >= 1))
    throw new Error(`createStepper: maxSteps must be at least 1, got ${maxSteps}`);
  let pending = 0;
  return {
    advance(elapsedMs) {
      if (!(elapsedMs > 0)) return 0;
      pending += elapsedMs;
      const steps = Math.min(Math.floor(pending / stepMs), maxSteps);
      pending = steps === maxSteps ? 0 : pending - steps * stepMs;
      return steps;
    },
    alpha: () => pending / stepMs,
    reset() {
      pending = 0;
    },
  };
};
