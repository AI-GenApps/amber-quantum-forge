import { createDefaultAdapter } from "@web-games/kit";
import { attachSystemMute } from "./audio";
import { createBundleStorage, plainCodec } from "./bundle";
import { createInertPortal } from "./inert";
import { createManualLifecycle } from "./lifecycle";
import { createTransitions } from "./transitions";
import type { BattleInfo, MutableAudio, Portal } from "./types";

/** The Playgama Bridge script: `https://bridge.playgama.com/v2/stable/playgama-bridge.js`, a global `bridge`. */
export interface PlaygamaBridge {
  readonly EVENT_NAME?: Readonly<Record<string, string>>;
  initialize(): Promise<void>;
  readonly platform: {
    readonly isAudioEnabled?: boolean;
    sendMessage(message: string, options?: Readonly<Record<string, string>>): Promise<void> | void;
    on?(event: string, listener: (value: unknown) => void): void;
    off?(event: string, listener: (value: unknown) => void): void;
  };
  readonly game?: {
    readonly visibilityState?: string;
    on?(event: string, listener: (state: string) => void): void;
    off?(event: string, listener: (state: string) => void): void;
  };
  readonly storage: {
    get(key: string): Promise<unknown>;
    set(key: string, value: unknown): Promise<void>;
  };
}

/** The same key as the pilot games on Playgama (`save_v1`), so one tool reads every game's save. */
export const PLAYGAMA_SAVE_KEY = "save_v1";
/** Playgama's cloud save slot holds 1 MiB. */
const MAX_SAVE_BYTES = 1024 * 1024;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

/** `window.bridge` when the Bridge script loaded and looks like the real thing. */
export const detectPlaygamaBridge = (scope: unknown = globalThis): PlaygamaBridge | null => {
  const candidate = isRecord(scope) ? scope.bridge : null;
  if (!isRecord(candidate) || typeof candidate.initialize !== "function") return null;
  const { platform, storage } = candidate;
  if (!isRecord(platform) || typeof platform.sendMessage !== "function") return null;
  if (!isRecord(storage) || typeof storage.get !== "function") return null;
  return candidate as unknown as PlaygamaBridge;
};

export interface PlaygamaOptions {
  /** Tests pass a fake; the game takes `window.bridge`. */
  readonly bridge?: PlaygamaBridge | null;
  readonly onError?: (context: string, error: unknown) => void;
}

const savedText = (raw: unknown): string | null => {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === "string" ? value : null;
};

export const createPlaygamaPortal = (options: PlaygamaOptions = {}): Portal => {
  const bridge = options.bridge === undefined ? detectPlaygamaBridge() : options.bridge;
  if (!bridge) return createInertPortal("playgama");
  const report = options.onError ?? (() => undefined);
  const names = bridge.EVENT_NAME ?? {};
  const audioEvent = names.AUDIO_STATE_CHANGED ?? "audio_state_changed";
  const pauseEvent = names.PAUSE_STATE_CHANGED ?? "pause_state_changed";
  const visibilityEvent = names.VISIBILITY_STATE_CHANGED ?? "visibility_state_changed";

  /** The Bridge is initialized (or failed to be): nothing else may touch it before this. */
  let bridgeStarting: Promise<void> | null = null;
  const bridgeReady = (): Promise<void> => {
    bridgeStarting ??= (async () => {
      try {
        await bridge.initialize();
      } catch (error) {
        report("playgama: initialize", error);
      }
      subscribe();
      setAudio(bridge.platform.isAudioEnabled !== false);
    })();
    return bridgeStarting;
  };
  /** The Bridge is up and the saved progress is read. */
  let starting: Promise<void> | null = null;
  const init = (): Promise<void> => {
    starting ??= bridgeReady().then(() => storage.hydrate());
    return starting;
  };

  const storage = createBundleStorage({
    name: "playgama",
    backend: {
      load: async () => {
        await bridgeReady();
        return savedText(await bridge.storage.get(PLAYGAMA_SAVE_KEY));
      },
      save: (text) => bridge.storage.set(PLAYGAMA_SAVE_KEY, text),
    },
    codec: plainCodec,
    maxBytes: MAX_SAVE_BYTES,
    fallback: createDefaultAdapter(),
    onError: report,
  });

  const lifecycle = createManualLifecycle(() => storage.flush());
  let platformPaused = false;
  /** The Bridge says the game is hidden, or the page itself is (Playgama rule 3.3.5: no sound in a hidden tab). */
  let bridgeHidden = false;
  let pageHidden = false;
  const hidden = (): boolean => bridgeHidden || pageHidden;

  const mutes = new Set<ReturnType<typeof attachSystemMute>>();
  let platformAudio = true;
  const syncState = (): void => {
    lifecycle.setPaused(platformPaused || hidden());
    const enabled = platformAudio && !hidden();
    for (const mute of mutes) mute.setEnabled(enabled);
  };
  const setAudio = (enabled: boolean): void => {
    platformAudio = enabled;
    syncState();
  };

  const onAudio = (value: unknown): void => setAudio(Boolean(value));
  const onPause = (value: unknown): void => {
    platformPaused = Boolean(value);
    syncState();
  };
  const onVisibility = (state: string): void => {
    bridgeHidden = state === "hidden";
    syncState();
  };
  const onPageVisibility = (): void => {
    pageHidden = globalThis.document?.hidden === true;
    syncState();
  };
  let subscribed = false;
  const subscribe = (): void => {
    if (subscribed) return;
    subscribed = true;
    bridge.platform.on?.(audioEvent, onAudio);
    bridge.platform.on?.(pauseEvent, onPause);
    bridge.game?.on?.(visibilityEvent, onVisibility);
    bridgeHidden = bridge.game?.visibilityState === "hidden";
    syncState();
  };
  // The page's own visibility too, in case the Bridge event is late or missing.
  globalThis.document?.addEventListener("visibilitychange", onPageVisibility);
  // Playgama rule 1.5.2: the Esc key must do nothing in the game. Stopped before any handler (the pause
  // sheet's own Escape included) can see it.
  const swallowEscape = (event: KeyboardEvent): void => {
    if (event.key === "Escape") event.stopPropagation();
  };
  globalThis.addEventListener?.("keydown", swallowEscape, true);

  /** Runs after `initialize` resolved, in call order: the Bridge must not be used before it. */
  const afterInit = (call: () => Promise<void> | void, context: string): void => {
    void bridgeReady()
      .then(call)
      .catch((error: unknown) => report(context, error));
  };
  const message = (name: string, info?: BattleInfo): void =>
    afterInit(
      () =>
        info?.level == null
          ? bridge.platform.sendMessage(name)
          : bridge.platform.sendMessage(name, { world: "campaign", level: String(info.level) }),
      `playgama: ${name}`,
    );

  const transitions = createTransitions({
    started: (info) => message("level_started", info),
    paused: (info) => message("level_paused", info),
    resumed: (info) => message("level_resumed", info),
    completed: (info) => message("level_completed", info),
    failed: (info) => message("level_failed", info),
  });

  return {
    id: "playgama",
    lifecycle,
    storage,
    init,
    loading: () => undefined,
    ready: () => message("game_ready"),
    battle: transitions,
    attachAudio(audio: MutableAudio) {
      const mute = attachSystemMute(audio, platformAudio && !hidden());
      mutes.add(mute);
      return () => {
        mute.detach();
        mutes.delete(mute);
      };
    },
    dispose() {
      globalThis.document?.removeEventListener("visibilitychange", onPageVisibility);
      globalThis.removeEventListener?.("keydown", swallowEscape, true);
      if (subscribed) {
        bridge.platform.off?.(audioEvent, onAudio);
        bridge.platform.off?.(pauseEvent, onPause);
        bridge.game?.off?.(visibilityEvent, onVisibility);
      }
      mutes.clear();
      lifecycle.dispose();
    },
  };
};
