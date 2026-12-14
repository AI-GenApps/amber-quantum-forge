import type { FixedLoop } from "@web-games/two-player-core";

/** Asks for a callback on the next display frame and returns a way to cancel it. */
export type FrameScheduler = (callback: () => void) => () => void;

export const rafScheduler: FrameScheduler = (callback) => {
  const handle = requestAnimationFrame(callback);
  return () => cancelAnimationFrame(handle);
};

/** Runs `loop.frame()` on every display frame until the returned function is called. */
export const runFrames = (
  loop: FixedLoop,
  schedule: FrameScheduler = rafScheduler,
): (() => void) => {
  let cancel: (() => void) | null = null;
  let stopped = false;
  const next = (): void => {
    cancel = schedule(() => {
      if (stopped) return;
      loop.frame();
      next();
    });
  };
  next();
  return () => {
    stopped = true;
    cancel?.();
  };
};
