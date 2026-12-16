import { createMemoryAdapter } from "@web-games/kit";
import { attachSystemMute } from "./audio";
import { createBundleStorage, envelopeCodec } from "./bundle";
import { createInertPortal } from "./inert";
import { createManualLifecycle } from "./lifecycle";
import type { MutableAudio, Portal } from "./types";

/** `ytgame`, from `https://www.youtube.com/game_api/v1`. */
export interface YouTubePlayablesSdk {
  readonly game: {
    firstFrameReady(): void;
    gameReady(): void;
    loadData(): Promise<string>;
    saveData(data: string): Promise<void>;
  };
  readonly system: {
    isAudioEnabled(): boolean;
    onAudioEnabledChange(callback: (enabled: boolean) => void): () => void;
    onPause(callback: () => void): () => void;
    onResume(callback: () => void): () => void;
  };
}

/** The envelope's `gameId`, matching the shared kit's Playables storage. */
export const YOUTUBE_GAME_ID = "crowd-cannon";
/** Cloud saves must be under 3 MiB. */
const MAX_SAVE_BYTES = 3 * 1024 * 1024 - 1;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

export const detectYouTubeSdk = (scope: unknown = globalThis): YouTubePlayablesSdk | null => {
  const candidate = isRecord(scope) ? scope.ytgame : null;
  if (!isRecord(candidate) || !isRecord(candidate.game) || !isRecord(candidate.system)) return null;
  if (typeof candidate.game.gameReady !== "function") return null;
  return candidate as unknown as YouTubePlayablesSdk;
};

export interface YouTubeOptions {
  readonly sdk?: YouTubePlayablesSdk | null;
  readonly onError?: (context: string, error: unknown) => void;
}

export const createYouTubePortal = (options: YouTubeOptions = {}): Portal => {
  const sdk = options.sdk === undefined ? detectYouTubeSdk() : options.sdk;
  if (!sdk) return createInertPortal("youtube");
  const report = options.onError ?? (() => undefined);

  // The save lives in the cloud save and nowhere else (a Playables rule). If it cannot be read the
  // game plays from memory and never writes, so the saved progress is not overwritten.
  const storage = createBundleStorage({
    name: "youtube-playables",
    backend: {
      load: () => sdk.game.loadData(),
      save: (text) => sdk.game.saveData(text),
    },
    codec: envelopeCodec(YOUTUBE_GAME_ID),
    maxBytes: MAX_SAVE_BYTES,
    fallback: createMemoryAdapter(),
    onError: report,
  });

  const lifecycle = createManualLifecycle(() => storage.flush());
  const guard = <T>(context: string, read: () => T, fallback: T): T => {
    try {
      return read();
    } catch (error) {
      report(context, error);
      return fallback;
    }
  };

  const mutes = new Set<ReturnType<typeof attachSystemMute>>();
  let audioOn = guard("youtube: isAudioEnabled", () => sdk.system.isAudioEnabled(), false);
  const stops = [
    sdk.system.onAudioEnabledChange((enabled) => {
      audioOn = enabled;
      for (const mute of mutes) mute.setEnabled(enabled);
    }),
    sdk.system.onPause(() => lifecycle.setPaused(true)),
    sdk.system.onResume(() => lifecycle.setPaused(false)),
  ];

  let firstFrame = false;
  let readySent = false;
  const init = async (): Promise<void> => {
    await storage.hydrate();
  };

  return {
    id: "youtube",
    lifecycle,
    storage,
    init,
    // The loading screen is up: the first frame is ready, and YouTube keeps its spinner until `gameReady`.
    loading() {
      if (firstFrame) return;
      firstFrame = true;
      guard("youtube: firstFrameReady", () => sdk.game.firstFrameReady(), undefined);
    },
    // gameReady must come after firstFrameReady and after the cloud save was read.
    ready() {
      if (readySent) return;
      readySent = true;
      void init().then(() => {
        if (!firstFrame) {
          firstFrame = true;
          guard("youtube: firstFrameReady", () => sdk.game.firstFrameReady(), undefined);
        }
        guard("youtube: gameReady", () => sdk.game.gameReady(), undefined);
      });
    },
    // Playables has no gameplay events: the pause and resume callbacks are all it asks for.
    battle: () => undefined,
    attachAudio(audio: MutableAudio) {
      const mute = attachSystemMute(audio, audioOn);
      mutes.add(mute);
      return () => {
        mute.detach();
        mutes.delete(mute);
      };
    },
    dispose() {
      for (const stop of stops) stop();
      mutes.clear();
      lifecycle.dispose();
    },
  };
};
