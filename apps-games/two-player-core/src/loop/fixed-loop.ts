import type { Clock } from "./clock";
import { createStepper, FIXED_STEP_MS, MAX_STEPS_PER_FRAME } from "./stepper";

export interface FixedLoopOptions {
  clock: Clock;
  /** Runs one fixed step. `index` counts steps since the loop was created. */
  update(index: number): void;
  /** Draws; `alpha` is how far into the next step the clock is (0 to 1). Not called while paused. */
  render?(alpha: number): void;
  /** Most frames drawn per second, for 30 fps battery saving. Updates always run at 60 Hz. Default 60. */
  fpsCap?: number;
  stepMs?: number;
  maxStepsPerFrame?: number;
}

export interface FrameResult {
  steps: number;
  rendered: boolean;
}

export interface FixedLoop {
  /** Call once per display frame (from the display frame callback): reads the clock and runs due steps. */
  frame(): FrameResult;
  pause(): void;
  /** Resumes without replaying the time spent paused. */
  resume(): void;
  readonly paused: boolean;
  /** Steps run so far. */
  readonly steps: number;
  setFpsCap(fps: number): void;
}

/**
 * A fixed-step loop on an injectable clock: logic advances in exact 1/60 s steps whatever the
 * frame rate, and drawing is capped separately. Given the same clock readings it runs the same
 * number of steps, so it is deterministic.
 */
export const createFixedLoop = (options: FixedLoopOptions): FixedLoop => {
  const stepMs = options.stepMs ?? FIXED_STEP_MS;
  const stepper = createStepper(stepMs, options.maxStepsPerFrame ?? MAX_STEPS_PER_FRAME);
  let fpsCap = options.fpsCap ?? 60;
  let last = options.clock.now();
  let lastRender = Number.NEGATIVE_INFINITY;
  let paused = false;
  let steps = 0;

  const minRenderGap = (): number => (fpsCap >= 60 ? 0 : 1000 / fpsCap - stepMs / 2);

  return {
    frame() {
      const now = options.clock.now();
      const elapsed = now - last;
      last = now;
      if (paused) return { steps: 0, rendered: false };
      const due = stepper.advance(elapsed);
      for (let i = 0; i < due; i += 1) {
        options.update(steps);
        steps += 1;
      }
      let rendered = false;
      if (options.render && now - lastRender >= minRenderGap()) {
        lastRender = now;
        options.render(stepper.alpha());
        rendered = true;
      }
      return { steps: due, rendered };
    },
    pause() {
      paused = true;
    },
    resume() {
      if (!paused) return;
      paused = false;
      last = options.clock.now();
      stepper.reset();
    },
    get paused() {
      return paused;
    },
    get steps() {
      return steps;
    },
    setFpsCap(fps) {
      if (!(fps > 0)) throw new Error(`setFpsCap: fps must be positive, got ${fps}`);
      fpsCap = fps;
    },
  };
};
