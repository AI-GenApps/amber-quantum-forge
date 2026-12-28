import { createPlayablesLifecycle } from "./lifecycle";
import { createPlayablesStorageAdapter } from "./storage";
import type {
  PlayablesApi,
  PlayablesAudioTarget,
  PlayablesRuntime,
  PlayablesRuntimeOptions,
} from "./types";

function resolveApi(): PlayablesApi {
  const scope = globalThis as typeof globalThis & { ytgame?: PlayablesApi };
  if (!scope.ytgame) throw new Error("The YouTube Playables SDK must load before game code");
  return scope.ytgame;
}

export function createPlayablesRuntime(options: PlayablesRuntimeOptions): PlayablesRuntime {
  const api = options.api ?? resolveApi();
  const report = options.onError ?? (() => undefined);
  const adapter = createPlayablesStorageAdapter(options.gameId, api.game);
  let storageReady = false;
  let firstFrameSignaled = false;
  let gameReadySignaled = false;
  let disposed = false;
  let audioEnabled = false;
  try {
    audioEnabled = api.system.isAudioEnabled();
  } catch (error) {
    report("reading YouTube audio setting", error);
  }
  const audioTargets = new Set<PlayablesAudioTarget>();
  const removeAudio = api.system.onAudioEnabledChange((enabled) => {
    audioEnabled = enabled;
    for (const target of [...audioTargets]) target.setSystemAudioEnabled(enabled);
  });
  const lifecycle = createPlayablesLifecycle({
    system: api.system,
    flush: () => adapter.flush(),
    onError: report,
  });
  void adapter.ready().then(
    () => {
      storageReady = true;
    },
    () => undefined,
  );
  const runtime: PlayablesRuntime = {
    adapter,
    lifecycle,
    get paused() {
      return lifecycle.paused;
    },
    subscribePaused(listener) {
      return lifecycle.subscribePaused(listener);
    },
    bindAudio(targets) {
      for (const target of targets) {
        audioTargets.add(target);
        target.setSystemAudioEnabled(audioEnabled);
      }
      return () => {
        for (const target of targets) audioTargets.delete(target);
      };
    },
    firstFrameReady() {
      if (disposed || firstFrameSignaled) return;
      api.game.firstFrameReady();
      firstFrameSignaled = true;
    },
    gameReady() {
      if (disposed || gameReadySignaled) return;
      if (!firstFrameSignaled) throw new Error("firstFrameReady must be called before gameReady");
      if (!storageReady) throw new Error("Playables cloud save must load before gameReady");
      api.game.gameReady();
      gameReadySignaled = true;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      removeAudio();
      lifecycle.dispose();
      audioTargets.clear();
    },
  };
  return runtime;
}
