import type { FixedLoop } from "@web-games/two-player-core";

/** Asks for a callback on the next display frame and returns a way to cancel it. */
export type FrameScheduler = (callback: () => void) => () => void;

export const rafScheduler: FrameScheduler = (callback) => {
  const handle = requestAnimationFrame(callback);
  return () => cancelAnimationFrame(handle);
};

/**
 * Runs `loop.frame()` on every display frame until the returned function is called.
 *
 * The next frame is requested before this one runs, so a throw in `frame()` can never leave the
 * loop dead without anyone knowing. With `onError`, a throw stops the loop and is handed over
 * (the play screen shows an error state); without it the throw surfaces and the loop keeps going.
 */
export const runFrames = (
  loop: FixedLoop,
  schedule: FrameScheduler = rafScheduler,
  onError?: (error: unknown) => void,
): (() => void) => {
  let cancel: (() => void) | null = null;
  let stopped = false;
  const stop = (): void => {
    stopped = true;
    cancel?.();
  };
  const next = (): void => {
    cancel = schedule(() => {
      if (stopped) return;
      next();
      try {
        loop.frame();
      } catch (error) {
        if (!onError) throw error;
        stop();
        onError(error);
      }
    });
  };
  next();
  return stop;
};
