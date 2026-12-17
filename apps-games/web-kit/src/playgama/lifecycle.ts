import type { BackOptions } from "../lifecycle";
import type { PlaygamaBridgeApi, PlaygamaLifecycle } from "./types";

interface PlaygamaLifecycleOptions {
  readonly bridge: PlaygamaBridgeApi;
  readonly flush: () => Promise<void>;
  readonly onAdActiveChange?: (active: boolean) => void;
  readonly onError?: (context: string, error: unknown) => void;
}

const isAdActiveState = (state: string): boolean => state === "loading" || state === "opened";

export function createPlaygamaLifecycle(options: PlaygamaLifecycleOptions): PlaygamaLifecycle {
  const { bridge, flush } = options;
  const report = options.onError ?? (() => undefined);
  const pauseListeners = new Set<() => void>();
  const resumeListeners = new Set<() => void>();
  const pauseStateListeners = new Set<(paused: boolean) => void>();
  const cleanups: Array<() => void> = [];

  let platformPaused = false;
  let visibilityHidden = bridge.game?.visibilityState === "hidden";
  let interstitialActive = isAdActiveState(bridge.advertisement?.interstitialState ?? "");
  let rewardedActive = isAdActiveState(bridge.advertisement?.rewardedState ?? "");
  let paused = platformPaused || visibilityHidden || interstitialActive || rewardedActive;
  let disposed = false;

  const sync = (): void => {
    if (disposed) return;
    const adActive = interstitialActive || rewardedActive;
    options.onAdActiveChange?.(adActive);
    const next = platformPaused || visibilityHidden || adActive;
    if (next === paused) return;
    paused = next;
    if (paused) {
      void flush().catch((error: unknown) => report("playgama.flush", error));
      for (const listener of [...pauseListeners]) listener();
    } else {
      for (const listener of [...resumeListeners]) listener();
    }
    for (const listener of [...pauseStateListeners]) listener(paused);
  };

  const pauseEvent = bridge.EVENT_NAME?.PAUSE_STATE_CHANGED ?? "pause_state_changed";
  const visibilityEvent = bridge.EVENT_NAME?.VISIBILITY_STATE_CHANGED ?? "visibility_state_changed";
  const interstitialEvent =
    bridge.EVENT_NAME?.INTERSTITIAL_STATE_CHANGED ?? "interstitial_state_changed";
  const rewardedEvent = bridge.EVENT_NAME?.REWARDED_STATE_CHANGED ?? "rewarded_state_changed";

  if (bridge.platform.on) {
    const onPauseState = (value: unknown): void => {
      platformPaused = Boolean(value);
      sync();
    };
    bridge.platform.on(pauseEvent, onPauseState);
    cleanups.push(() => bridge.platform.off?.(pauseEvent, onPauseState));
  }

  if (bridge.game?.on) {
    const onVisibility = (state: string): void => {
      visibilityHidden = state === "hidden";
      sync();
    };
    bridge.game.on(visibilityEvent, onVisibility);
    cleanups.push(() => bridge.game?.off?.(visibilityEvent, onVisibility));
  }

  if (bridge.advertisement?.on) {
    const onInterstitial = (state: string): void => {
      interstitialActive = isAdActiveState(state);
      sync();
    };
    const onRewarded = (state: string): void => {
      rewardedActive = isAdActiveState(state);
      sync();
    };
    bridge.advertisement.on(interstitialEvent, onInterstitial);
    bridge.advertisement.on(rewardedEvent, onRewarded);
    cleanups.push(() => bridge.advertisement?.off?.(interstitialEvent, onInterstitial));
    cleanups.push(() => bridge.advertisement?.off?.(rewardedEvent, onRewarded));
  }

  return {
    get paused() {
      return paused;
    },
    onPause(listener) {
      pauseListeners.add(listener);
      return () => void pauseListeners.delete(listener);
    },
    onResume(listener) {
      resumeListeners.add(listener);
      return () => void resumeListeners.delete(listener);
    },
    onPauseStateChange(handler) {
      pauseStateListeners.add(handler);
      return () => void pauseStateListeners.delete(handler);
    },
    onBack(_handler: () => boolean, _options?: BackOptions) {
      return () => undefined;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const cleanup of cleanups.splice(0)) cleanup();
      pauseListeners.clear();
      resumeListeners.clear();
      pauseStateListeners.clear();
    },
  };
}
