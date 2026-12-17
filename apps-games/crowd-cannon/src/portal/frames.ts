import type { Lifecycle } from "@web-games/kit";

type FrameScheduler = (callback: (nowMs: number) => void) => () => void;

/**
 * Stops the game loop while the portal has the game paused: a frame that arrives during the pause is
 * not delivered, and the callback is scheduled again when the portal resumes. (YouTube Playables
 * requires the game loop and rendering to stop on pause.)
 */
export const gateFrames = (
  frames: FrameScheduler,
  lifecycle: Pick<Lifecycle, "onPause" | "onResume">,
): FrameScheduler => {
  let paused = false;
  const parked = new Set<() => void>();
  lifecycle.onPause(() => {
    paused = true;
  });
  lifecycle.onResume(() => {
    paused = false;
    for (const wake of [...parked]) wake();
  });
  return (callback) => {
    let cancelled = false;
    let cancelFrame = (): void => undefined;
    const schedule = (): void => {
      parked.delete(schedule);
      cancelFrame = frames((now) => {
        if (cancelled) return;
        if (paused) parked.add(schedule);
        else callback(now);
      });
    };
    schedule();
    return () => {
      cancelled = true;
      parked.delete(schedule);
      cancelFrame();
    };
  };
};
