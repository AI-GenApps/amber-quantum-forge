import { createDefaultAdapter, createLifecycle } from "@web-games/kit";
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
export const INIT_WAIT_MS = 4000;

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

  /** `sdk.init()` is over (or gave up): nothing else may touch the SDK before this. */
  let sdkStarting: Promise<void> | null = null;
  const sdkReady = (): Promise<void> => {
    sdkStarting ??= (async () => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        await Promise.race([
          sdk.init(),
          new Promise<void>((resolve) => {
            timer = setTimeout(resolve, waitMs);
          }),
        ]);
      } catch (error) {
        report("crazygames: init", error);
      }
      clearTimeout(timer);
      if (!usable()) return;
      setAudio(sdk.game.settings?.muteAudio === true);
      sdk.game.addSettingsChangeListener?.(onSettings);
    })();
    return sdkStarting;
  };
  /** The SDK is up and the saved progress is read. */
  let starting: Promise<void> | null = null;
  const init = (): Promise<void> => {
    starting ??= sdkReady().then(() => storage.hydrate());
    return starting;
  };

  const storage = createBundleStorage({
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
    fallback: createDefaultAdapter(),
    onError: report,
  });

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
  const transitions = createTransitions({
    started: () => gameplay(true),
    resumed: () => gameplay(true),
    paused: () => gameplay(false),
    completed: () => gameplay(false),
    failed: () => gameplay(false),
    abandoned: () => gameplay(false),
  });

  const lifecycle = createLifecycle();
  return {
    id: "crazygames",
    lifecycle,
    storage,
    init,
    loading: () => afterInit(() => sdk.game.loadingStart(), "crazygames: loadingStart"),
    ready: () => afterInit(() => sdk.game.loadingStop(), "crazygames: loadingStop"),
    battle: transitions,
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
