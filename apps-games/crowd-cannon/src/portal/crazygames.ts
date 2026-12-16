import {
  createDefaultAdapter,
  createLifecycle,
  type LifecycleOptions,
  type StorageAdapter,
} from "@web-games/kit";
import { attachSystemMute } from "./audio";
import { createBundleStorage, plainCodec } from "./bundle";
import { createInertPortal } from "./inert";
import { createTransitions } from "./transitions";
import type { MutableAudio, Portal } from "./types";

interface CrazySettings {
  readonly muteAudio?: boolean;
}

/** `window.CrazyGames.SDK`, from `https://sdk.crazygames.com/crazygames-sdk-v3.js`. */
export interface CrazyGamesSdk {
  init(): Promise<void>;
  readonly environment?: string;
  readonly game: {
    loadingStart(): void;
    loadingStop(): void;
    gameplayStart(): void;
    gameplayStop(): void;
    readonly settings?: CrazySettings;
    addSettingsChangeListener?(listener: (settings: CrazySettings) => void): void;
    removeSettingsChangeListener?(listener: (settings: CrazySettings) => void): void;
  };
  readonly data?: {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
  };
}

/** One key holds the whole save; the Data module keeps up to 1 MiB of JSON per game. */
export const CRAZYGAMES_SAVE_KEY = "glimmerhorn-save";
const MAX_SAVE_BYTES = 1024 * 1024;
/**
 * `init()` waits 7 seconds for CrazyGames on any other domain before it gives up. The game does not
 * wait that long: on the real site init takes a moment, and anywhere else the game just starts.
 */
const INIT_WAIT_MS = 4000;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

export const detectCrazyGamesSdk = (scope: unknown = globalThis): CrazyGamesSdk | null => {
  const root = isRecord(scope) ? scope.CrazyGames : null;
  const sdk = isRecord(root) ? root.SDK : null;
  if (!isRecord(sdk) || typeof sdk.init !== "function" || !isRecord(sdk.game)) return null;
  return sdk as unknown as CrazyGamesSdk;
};

export interface CrazyGamesOptions {
  readonly sdk?: CrazyGamesSdk | null;
  readonly initWaitMs?: number;
  /** Tests pass the page-visibility source the game's lifecycle listens to. */
  readonly visibility?: LifecycleOptions["visibility"];
  readonly onError?: (context: string, error: unknown) => void;
}

export const createCrazyGamesPortal = (options: CrazyGamesOptions = {}): Portal => {
  const sdk = options.sdk === undefined ? detectCrazyGamesSdk() : options.sdk;
  if (!sdk) return createInertPortal("crazygames");
  const report = options.onError ?? (() => undefined);
  const waitMs = options.initWaitMs ?? INIT_WAIT_MS;
  /** The SDK only works on CrazyGames ("crazygames") and on localhost ("local"); elsewhere calls throw. */
  const usable = (): boolean => sdk.environment === "local" || sdk.environment === "crazygames";

  const mutes = new Set<ReturnType<typeof attachSystemMute>>();
  let audioOn = true;
  const setAudio = (muted: boolean): void => {
    audioOn = !muted;
    for (const mute of mutes) mute.setEnabled(audioOn);
  };
  const onSettings = (settings: CrazySettings): void => setAudio(settings.muteAudio === true);

  /**
   * `sdk.init()` has finished, however long it took. The setup that needs the SDK (portal mute, its
   * listener, gameplay events, the save) waits for this and is never abandoned: the start of the game
   * only waits `waitMs` for it (see `init`).
   */
  let sdkStarting: Promise<void> | null = null;
  const sdkReady = (): Promise<void> => {
    sdkStarting ??= (async () => {
      try {
        await sdk.init();
      } catch (error) {
        report("crazygames: init", error);
      }
      if (!usable()) return;
      setAudio(sdk.game.settings?.muteAudio === true);
      sdk.game.addSettingsChangeListener?.(onSettings);
    })();
    return sdkStarting;
  };

  const device = createDefaultAdapter();
  const cloud = createBundleStorage({
    name: "crazygames",
    backend: {
      load: async () => {
        await sdkReady();
        if (!usable() || !sdk.data) throw new Error("the Data module is not available here");
        return sdk.data.getItem(CRAZYGAMES_SAVE_KEY);
      },
      save: async (text) => {
        if (!usable() || !sdk.data) throw new Error("the Data module is not available here");
        sdk.data.setItem(CRAZYGAMES_SAVE_KEY, text);
      },
    },
    codec: plainCodec,
    maxBytes: MAX_SAVE_BYTES,
    fallback: device,
    onError: report,
  });
  /**
   * The save lives in the Data module. If the SDK was too slow to wait for, the game starts on the
   * device storage and the writes made meanwhile are kept in `gap`; when the SDK is up they are
   * replayed into the Data module, which is used from then on.
   */
  let onDevice = false;
  const gap = new Map<string, string | null>();
  const switchToCloud = async (): Promise<void> => {
    await sdkReady();
    if (!usable() || !sdk.data) return;
    await cloud.hydrate();
    for (const [key, value] of gap) {
      if (value === null) await cloud.remove(key);
      else await cloud.set(key, value);
    }
    gap.clear();
    onDevice = false;
  };
  const storage: StorageAdapter = {
    name: "crazygames",
    get: (key) => (onDevice ? device.get(key) : cloud.get(key)),
    async set(key, value) {
      if (!onDevice) return cloud.set(key, value);
      gap.set(key, value);
      return device.set(key, value);
    },
    async remove(key) {
      if (!onDevice) return cloud.remove(key);
      gap.set(key, null);
      return device.remove(key);
    },
  };

  /** The SDK is up and the saved progress is read; gives up waiting after `waitMs` and starts anyway. */
  let starting: Promise<void> | null = null;
  const init = (): Promise<void> => {
    starting ??= (async () => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const ready = await Promise.race([
        sdkReady().then(() => true),
        new Promise<boolean>((resolve) => {
          timer = setTimeout(() => resolve(false), waitMs);
        }),
      ]);
      clearTimeout(timer);
      if (ready) {
        await cloud.hydrate();
        return;
      }
      onDevice = true;
      void switchToCloud().catch((error: unknown) => report("crazygames: save", error));
    })();
    return starting;
  };

  /** Runs once `init` is over, in call order, and only where the SDK works. */
  const afterInit = (call: () => void, context: string): void => {
    void sdkReady()
      .then(() => {
        if (usable()) call();
      })
      .catch((error: unknown) => report(context, error));
  };
  // Gameplay events are sent as the player's play starts and stops, never twice in a row.
  let playing = false;
  const gameplay = (start: boolean): void => {
    if (playing === start) return;
    playing = start;
    afterInit(
      () => (start ? sdk.game.gameplayStart() : sdk.game.gameplayStop()),
      "crazygames: gameplay",
    );
  };
  const lifecycle = createLifecycle(
    options.visibility === undefined ? {} : { visibility: options.visibility },
  );
  // A pause that comes from the page going to the background is not the player pausing: CrazyGames
  // wants `gameplayStop` for the player's own pause only. If the player is then still in the pause
  // sheet when the page comes back, that is the moment gameplay has stopped.
  let pageHidden = false;
  let sheetOpen = false;
  let stopOwed = false;
  lifecycle.onPause(() => {
    pageHidden = true;
  });
  lifecycle.onResume(() => {
    pageHidden = false;
    if (stopOwed && sheetOpen) gameplay(false);
    stopOwed = false;
  });
  const transitions = createTransitions({
    started: () => gameplay(true),
    resumed: () => gameplay(true),
    paused: () => {
      if (pageHidden) stopOwed = true;
      else gameplay(false);
    },
    completed: () => gameplay(false),
    failed: () => gameplay(false),
    abandoned: () => gameplay(false),
  });

  return {
    id: "crazygames",
    lifecycle,
    storage,
    init,
    loading: () => afterInit(() => sdk.game.loadingStart(), "crazygames: loadingStart"),
    ready: () => afterInit(() => sdk.game.loadingStop(), "crazygames: loadingStop"),
    battle: (phase, info) => {
      sheetOpen = phase === "paused";
      if (phase !== "paused") stopOwed = false;
      transitions(phase, info);
    },
    attachAudio(audio: MutableAudio) {
      const mute = attachSystemMute(audio, audioOn);
      mutes.add(mute);
      return () => {
        mute.detach();
        mutes.delete(mute);
      };
    },
    dispose() {
      sdk.game.removeSettingsChangeListener?.(onSettings);
      mutes.clear();
      lifecycle.dispose();
    },
  };
};
