import { createPlaygamaLifecycle } from "./lifecycle";
import { createPlaygamaStorageAdapter } from "./storage";
import type {
  PlaygamaAudioTarget,
  PlaygamaBridgeApi,
  PlaygamaDeviceType,
  PlaygamaRuntime,
  PlaygamaRuntimeOptions,
} from "./types";

const DEFAULT_AD_START_TIMEOUT_MS = 1200;
/** Hard cap on one interstitial: an ad that starts but never reports closed must not strand the UI. */
const DEFAULT_AD_MAX_DURATION_MS = 75_000;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

export function detectPlaygamaBridge(scope: unknown = globalThis): PlaygamaBridgeApi | null {
  if (!isRecord(scope)) return null;
  const candidate = scope.bridge;
  if (!isRecord(candidate)) return null;
  if (typeof candidate.initialize !== "function") return null;
  if (!isRecord(candidate.platform) || typeof candidate.platform.sendMessage !== "function") {
    return null;
  }
  if (
    !isRecord(candidate.storage) ||
    typeof candidate.storage.get !== "function" ||
    typeof candidate.storage.set !== "function"
  ) {
    return null;
  }
  return candidate as unknown as PlaygamaBridgeApi;
}

function normalizeDeviceType(raw: string | undefined): PlaygamaDeviceType {
  if (raw === "mobile" || raw === "tablet" || raw === "tv" || raw === "desktop") return raw;
  return "desktop";
}

export function createPlaygamaRuntime(
  options: PlaygamaRuntimeOptions = {},
): PlaygamaRuntime | null {
  const bridge = options.bridge ?? detectPlaygamaBridge();
  if (!bridge) return null;

  const report = options.onError ?? (() => undefined);
  const adStartTimeoutMs = options.adStartTimeoutMs ?? DEFAULT_AD_START_TIMEOUT_MS;
  const adMaxDurationMs = options.adMaxDurationMs ?? DEFAULT_AD_MAX_DURATION_MS;
  const audioTargets = new Set<PlaygamaAudioTarget>();

  let initialized = false;
  let initPromise: Promise<void> | null = null;
  let readySent = false;
  let disposed = false;
  let platformAudioEnabled = bridge.platform.isAudioEnabled !== false;
  let adActive = false;

  const syncAudioTargets = (): void => {
    const enabled = platformAudioEnabled && !adActive;
    for (const target of audioTargets) target.setSystemAudioEnabled(enabled);
  };

  const storage = createPlaygamaStorageAdapter({
    storage: bridge.storage,
    ...(options.storageKey !== undefined ? { storageKey: options.storageKey } : {}),
    onError: report,
  });

  const lifecycle = createPlaygamaLifecycle({
    bridge,
    flush: () => storage.flush(),
    onAdActiveChange: (active) => {
      if (adActive === active) return;
      adActive = active;
      syncAudioTargets();
    },
    onError: report,
  });

  const audioEvent = bridge.EVENT_NAME?.AUDIO_STATE_CHANGED ?? "audio_state_changed";
  const onAudioState = (value: unknown): void => {
    platformAudioEnabled = Boolean(value);
    syncAudioTargets();
  };
  bridge.platform.on?.(audioEvent, onAudioState);

  const initialize = (): Promise<void> => {
    if (initialized) return Promise.resolve();
    if (!initPromise) {
      initPromise = (async () => {
        try {
          await bridge.initialize();
        } catch (error) {
          report("playgama.initialize", error);
        }
        platformAudioEnabled = bridge.platform.isAudioEnabled !== false;
        syncAudioTargets();
        await storage.hydrate();
        initialized = true;
      })();
    }
    return initPromise;
  };

  const markGameReady = async (): Promise<void> => {
    if (readySent) return;
    readySent = true;
    await initialize();
    try {
      await bridge.platform.sendMessage("game_ready");
    } catch (error) {
      report("playgama.game_ready", error);
    }
  };

  const showInterstitial = async (placement?: string): Promise<void> => {
    const advertisement = bridge.advertisement;
    if (!advertisement?.showInterstitial || adActive || disposed) return;
    await initialize();
    if (!advertisement.on) {
      try {
        advertisement.showInterstitial(placement);
      } catch (error) {
        report("playgama.showInterstitial", error);
      }
      return;
    }

    const eventName = bridge.EVENT_NAME?.INTERSTITIAL_STATE_CHANGED ?? "interstitial_state_changed";
    await new Promise<void>((resolve) => {
      let settled = false;
      let started = false;
      const finish = (): void => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        clearTimeout(hardCapTimer);
        advertisement.off?.(eventName, onState);
        resolve();
      };
      const onState = (state: string): void => {
        if (state === "loading" || state === "opened") {
          started = true;
          clearTimeout(timer);
          return;
        }
        if (state === "closed" || state === "failed") finish();
      };
      const timer = setTimeout(() => {
        if (!started) finish();
      }, adStartTimeoutMs);
      const hardCapTimer = setTimeout(finish, adMaxDurationMs);

      advertisement.on?.(eventName, onState);
      try {
        advertisement.showInterstitial?.(placement);
      } catch (error) {
        report("playgama.showInterstitial", error);
        finish();
      }
    });
  };

  return {
    active: true,
    get platformId() {
      return bridge.platform.id ?? "mock";
    },
    get language() {
      return bridge.platform.language ?? "en";
    },
    get deviceType() {
      return normalizeDeviceType(bridge.device?.type);
    },
    get isDesktop() {
      return normalizeDeviceType(bridge.device?.type) === "desktop";
    },
    get isExternalLinksAllowed() {
      return bridge.platform.isExternalLinksAllowed === true;
    },
    storage,
    lifecycle,
    initialize,
    markGameReady,
    attachAudio(target) {
      audioTargets.add(target);
      target.setSystemAudioEnabled(platformAudioEnabled && !adActive);
      return () => void audioTargets.delete(target);
    },
    showInterstitial,
    dispose() {
      if (disposed) return;
      disposed = true;
      bridge.platform.off?.(audioEvent, onAudioState);
      audioTargets.clear();
      lifecycle.dispose();
    },
  };
}
