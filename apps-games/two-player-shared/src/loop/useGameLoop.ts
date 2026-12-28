import { type Clock, createFixedLoop, type FixedLoop } from "@web-games/two-player-core";
import { useEffect, useRef } from "preact/hooks";
import { systemClock } from "./clock";
import { type FrameScheduler, rafScheduler, runFrames } from "./frames";

export interface GameLoopOptions {
  /** One fixed 1/60 s step. */
  update(): void;
  /** Called after the steps of a frame, at most `fpsCap` times a second. */
  render?(alpha: number): void;
  /** 30 or 60 frames drawn per second; logic always runs at 60 Hz. */
  fpsCap: number;
  /** False pauses the loop (the app is in the background, or a menu is open). */
  running: boolean;
  /** A step or render threw: the loop has stopped. Without it the error is rethrown per frame. */
  onError?(error: unknown): void;
  clock?: Clock | undefined;
  schedule?: FrameScheduler | undefined;
}

/** Runs a fixed-step loop on display frames while mounted and `running`. */
export function useGameLoop(options: GameLoopOptions): void {
  const latest = useRef(options);
  latest.current = options;
  const loop = useRef<FixedLoop | null>(null);

  useEffect(() => {
    const instance = createFixedLoop({
      clock: latest.current.clock ?? systemClock,
      fpsCap: latest.current.fpsCap,
      update: () => latest.current.update(),
      render: (alpha) => latest.current.render?.(alpha),
    });
    loop.current = instance;
    if (!latest.current.running) instance.pause();
    const stop = runFrames(instance, latest.current.schedule ?? rafScheduler, (error) => {
      const handler = latest.current.onError;
      if (!handler) throw error;
      handler(error);
    });
    return () => {
      stop();
      loop.current = null;
    };
  }, []);

  useEffect(() => {
    if (options.running) loop.current?.resume();
    else loop.current?.pause();
  }, [options.running]);

  useEffect(() => {
    loop.current?.setFpsCap(options.fpsCap);
  }, [options.fpsCap]);
}
