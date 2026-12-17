import type { BackOptions } from "../lifecycle";
import type { PlayablesLifecycle, PlayablesSystemApi } from "./types";

interface PlayablesLifecycleOptions {
  readonly system: PlayablesSystemApi;
  readonly flush: () => Promise<void>;
  readonly onError?: (context: string, error: unknown) => void;
}

export function createPlayablesLifecycle(options: PlayablesLifecycleOptions): PlayablesLifecycle {
  const pauses = new Set<() => void | Promise<void>>();
  const resumes = new Set<() => void>();
  const pauseState = new Set<(paused: boolean) => void>();
  let paused = false;
  let disposed = false;
  const report = options.onError ?? (() => undefined);
  const onPause = (): void => {
    if (disposed || paused) return;
    paused = true;
    for (const listener of [...pauseState]) listener(true);
    void (async () => {
      const results = await Promise.allSettled(
        [...pauses].map((listener) => {
          try {
            return Promise.resolve(listener());
          } catch (error) {
            return Promise.reject(error);
          }
        }),
      );
      for (const result of results) {
        if (result.status === "rejected") report("running Playables pause listener", result.reason);
      }
      try {
        await options.flush();
      } catch (error) {
        report("flushing cloud save on pause", error);
      }
    })();
  };
  const onResume = (): void => {
    if (disposed || !paused) return;
    paused = false;
    for (const listener of [...pauseState]) listener(false);
    for (const listener of [...resumes]) listener();
  };
  const removePause = options.system.onPause(onPause);
  const removeResume = options.system.onResume(onResume);
  const lifecycle: PlayablesLifecycle = {
    isNative: false,
    get paused() {
      return paused;
    },
    subscribePaused(listener) {
      pauseState.add(listener);
      listener(paused);
      return () => void pauseState.delete(listener);
    },
    onPause(listener) {
      pauses.add(listener);
      return () => void pauses.delete(listener);
    },
    onResume(listener) {
      resumes.add(listener);
      return () => void resumes.delete(listener);
    },
    onBack(_handler: () => boolean, _options?: BackOptions) {
      return () => undefined;
    },
    async setupDisplay() {
      return undefined;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      removePause();
      removeResume();
      pauses.clear();
      resumes.clear();
      pauseState.clear();
    },
  };
  return lifecycle;
}
