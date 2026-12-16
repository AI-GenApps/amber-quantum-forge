import type { Lifecycle } from "@web-games/kit";

/** A lifecycle the portal drives by hand: pause and resume come from the SDK, never from the page. */
export interface ManualLifecycle extends Lifecycle {
  readonly paused: boolean;
  /** Set by the adapter; `flush` runs first when the game pauses, so progress is saved before the portal stops it. */
  setPaused(paused: boolean): void;
}

export const createManualLifecycle = (flush: () => Promise<void> = async () => undefined) => {
  const pauses = new Set<() => void>();
  const resumes = new Set<() => void>();
  let paused = false;
  let disposed = false;
  const lifecycle: ManualLifecycle = {
    isNative: false,
    get paused() {
      return paused;
    },
    setPaused(next) {
      if (disposed || next === paused) return;
      paused = next;
      if (next) void flush().catch(() => undefined);
      for (const listener of [...(next ? pauses : resumes)]) listener();
    },
    onPause(listener) {
      pauses.add(listener);
      return () => void pauses.delete(listener);
    },
    onResume(listener) {
      resumes.add(listener);
      return () => void resumes.delete(listener);
    },
    // Portals have no back button: the player leaves through the game's own screens.
    onBack: () => () => undefined,
    setupDisplay: async () => undefined,
    dispose() {
      disposed = true;
      pauses.clear();
      resumes.clear();
    },
  };
  return lifecycle;
};
