import { describe, expect, it, vi } from "vitest";
import { createFakeContext } from "../audio/fake-context";
import { createAudioManager } from "../audio/manager";
import { createPlaygamaRuntime, detectPlaygamaBridge } from "./runtime";
import { DEFAULT_PLAYGAMA_STORAGE_KEY, MAX_PLAYGAMA_SAVE_BYTES } from "./storage";
import type { PlaygamaBridgeApi } from "./types";

interface MockBridgeControl {
  readonly bridge: PlaygamaBridgeApi;
  readonly messages: string[];
  readonly stored: Map<string, unknown>;
  readonly emitPlatform: (event: string, value: unknown) => void;
  readonly emitGame: (event: string, state: string) => void;
  readonly emitAd: (event: string, state: string) => void;
  readonly showInterstitialSpy: ReturnType<typeof vi.fn>;
  readonly initializeSpy: ReturnType<typeof vi.fn>;
}

function createMockBridge(
  overrides: {
    id?: string;
    language?: string;
    deviceType?: string;
    isAudioEnabled?: boolean;
    isExternalLinksAllowed?: boolean;
    initialData?: unknown;
    wrapArrayGet?: boolean;
    /** Number of leading storage.get calls that throw before reads succeed. */
    getFailures?: number;
  } = {},
): MockBridgeControl {
  const platformListeners = new Map<string, Set<(value: unknown) => void>>();
  const gameListeners = new Map<string, Set<(state: string) => void>>();
  const adListeners = new Map<string, Set<(state: string) => void>>();
  const messages: string[] = [];
  const stored = new Map<string, unknown>();
  if (overrides.initialData !== undefined) {
    stored.set(DEFAULT_PLAYGAMA_STORAGE_KEY, overrides.initialData);
  }

  let remainingGetFailures = overrides.getFailures ?? 0;
  const initializeSpy = vi.fn(async () => undefined);
  const showInterstitialSpy = vi.fn((_placement?: string) => undefined);

  const add = <T>(map: Map<string, Set<T>>, event: string, fn: T): void => {
    let set = map.get(event);
    if (!set) {
      set = new Set();
      map.set(event, set);
    }
    set.add(fn);
  };

  const bridge: PlaygamaBridgeApi = {
    EVENT_NAME: {
      AUDIO_STATE_CHANGED: "audio_state_changed",
      PAUSE_STATE_CHANGED: "pause_state_changed",
      INTERSTITIAL_STATE_CHANGED: "interstitial_state_changed",
      REWARDED_STATE_CHANGED: "rewarded_state_changed",
      VISIBILITY_STATE_CHANGED: "visibility_state_changed",
    },
    initialize: initializeSpy,
    platform: {
      id: overrides.id ?? "playgama",
      language: overrides.language ?? "en",
      isAudioEnabled: overrides.isAudioEnabled ?? true,
      isExternalLinksAllowed: overrides.isExternalLinksAllowed ?? false,
      sendMessage: (message) => {
        messages.push(message);
      },
      on: (event, listener) => add(platformListeners, event, listener),
      off: (event, listener) => void platformListeners.get(event)?.delete(listener),
    },
    device: {
      type: overrides.deviceType ?? "mobile",
    },
    game: {
      visibilityState: "visible",
      on: (event, listener) => add(gameListeners, event, listener),
      off: (event, listener) => void gameListeners.get(event)?.delete(listener),
    },
    storage: {
      get: async (key) => {
        if (remainingGetFailures > 0) {
          remainingGetFailures -= 1;
          throw new Error("storage unavailable");
        }
        const lookup = Array.isArray(key) ? (key[0] ?? "") : key;
        const value = stored.get(lookup) ?? null;
        return overrides.wrapArrayGet ? [value] : value;
      },
      set: async (key, value) => {
        const lookup = Array.isArray(key) ? (key[0] ?? "") : key;
        stored.set(lookup, value);
      },
    },
    advertisement: {
      showInterstitial: showInterstitialSpy,
      on: (event, listener) => add(adListeners, event, listener),
      off: (event, listener) => void adListeners.get(event)?.delete(listener),
    },
  };

  return {
    bridge,
    messages,
    stored,
    showInterstitialSpy,
    initializeSpy,
    emitPlatform: (event, value) => {
      for (const listener of [...(platformListeners.get(event) ?? [])]) listener(value);
    },
    emitGame: (event, state) => {
      for (const listener of [...(gameListeners.get(event) ?? [])]) listener(state);
    },
    emitAd: (event, state) => {
      for (const listener of [...(adListeners.get(event) ?? [])]) listener(state);
    },
  };
}

describe("playgama runtime", () => {
  it("returns null when no Playgama bridge is present", () => {
    expect(detectPlaygamaBridge({})).toBeNull();
    expect(createPlaygamaRuntime()).toBeNull();
  });

  it("initializes once, sends game_ready once, and exposes platform metadata", async () => {
    const mock = createMockBridge({
      id: "yandex",
      language: "es",
      deviceType: "mobile",
      isExternalLinksAllowed: false,
    });
    const runtime = createPlaygamaRuntime({ bridge: mock.bridge });
    expect(runtime).not.toBeNull();
    if (!runtime) return;

    await Promise.all([runtime.initialize(), runtime.initialize()]);
    expect(mock.initializeSpy).toHaveBeenCalledTimes(1);
    expect(runtime.platformId).toBe("yandex");
    expect(runtime.language).toBe("es");
    expect(runtime.deviceType).toBe("mobile");
    expect(runtime.isDesktop).toBe(false);
    expect(runtime.isExternalLinksAllowed).toBe(false);

    await runtime.markGameReady();
    await runtime.markGameReady();
    expect(mock.messages).toEqual(["game_ready"]);
    runtime.dispose();
  });

  it("persists all keys in one Bridge storage bundle without touching localStorage", async () => {
    const mock = createMockBridge({
      initialData: JSON.stringify({ "game.settings": '{"sound":false}' }),
      wrapArrayGet: true,
    });
    const runtime = createPlaygamaRuntime({ bridge: mock.bridge });
    if (!runtime) throw new Error("Expected runtime");

    await runtime.initialize();
    expect(await runtime.storage.get("game.settings")).toBe('{"sound":false}');

    await runtime.storage.set("game.profile", '{"level":3}');
    expect(await runtime.storage.get("game.profile")).toBe('{"level":3}');

    await runtime.storage.remove("game.settings");
    expect(await runtime.storage.get("game.settings")).toBeNull();

    const savedRaw = mock.stored.get(DEFAULT_PLAYGAMA_STORAGE_KEY);
    expect(typeof savedRaw).toBe("string");
    expect(JSON.parse(savedRaw as string)).toEqual({ "game.profile": '{"level":3}' });
    runtime.dispose();
  });

  it("coordinates audio mute and pause across platform events, visibility, and interstitial ads", async () => {
    const mock = createMockBridge({ isAudioEnabled: false, deviceType: "desktop" });
    const runtime = createPlaygamaRuntime({ bridge: mock.bridge, adStartTimeoutMs: 50 });
    if (!runtime) throw new Error("Expected runtime");
    await runtime.initialize();

    const ctx = createFakeContext();
    const audio = createAudioManager({ createContext: () => ctx });
    audio.addBuffer("click", { tag: "click" });
    await audio.unlock();

    const detachAudio = runtime.attachAudio(audio);
    expect(audio.play("click")).toBe(false);

    mock.emitPlatform("audio_state_changed", true);
    expect(audio.play("click")).toBe(true);

    const events: string[] = [];
    runtime.lifecycle.onPause(() => events.push("pause"));
    runtime.lifecycle.onResume(() => events.push("resume"));

    mock.emitPlatform("pause_state_changed", true);
    expect(runtime.lifecycle.paused).toBe(true);
    mock.emitGame("visibility_state_changed", "hidden");
    mock.emitPlatform("pause_state_changed", false);
    expect(runtime.lifecycle.paused).toBe(true);
    mock.emitGame("visibility_state_changed", "visible");
    expect(runtime.lifecycle.paused).toBe(false);
    expect(events).toEqual(["pause", "resume"]);

    const adDone = runtime.showInterstitial("level_complete");
    await Promise.resolve();
    expect(mock.showInterstitialSpy).toHaveBeenCalledWith("level_complete");
    mock.emitAd("interstitial_state_changed", "opened");
    expect(runtime.lifecycle.paused).toBe(true);
    expect(audio.play("click")).toBe(false);

    mock.emitAd("interstitial_state_changed", "closed");
    await adDone;
    expect(runtime.lifecycle.paused).toBe(false);
    expect(audio.play("click")).toBe(true);

    detachAudio();
    runtime.dispose();
  });

  it("resolves showInterstitial cleanly when the host never emits ad states", async () => {
    const mock = createMockBridge();
    const runtime = createPlaygamaRuntime({ bridge: mock.bridge, adStartTimeoutMs: 20 });
    if (!runtime) throw new Error("Expected runtime");

    await runtime.showInterstitial("between_rounds");
    expect(mock.showInterstitialSpy).toHaveBeenCalledWith("between_rounds");
    runtime.dispose();
  });

  it("never overwrites an existing save when the first read fails, and retries the read", async () => {
    const saved = JSON.stringify({ "game.profile": '{"level":9}' });
    const mock = createMockBridge({ initialData: saved, getFailures: 1 });
    const onError = vi.fn();
    const runtime = createPlaygamaRuntime({ bridge: mock.bridge, onError });
    if (!runtime) throw new Error("Expected runtime");

    await runtime.initialize();
    expect(onError).toHaveBeenCalledWith("playgama.storage.get", expect.any(Error));
    await runtime.storage.flush();
    expect(mock.stored.get(DEFAULT_PLAYGAMA_STORAGE_KEY)).toBe(saved);

    // The next write retries the read first and merges into the stored bundle.
    await runtime.storage.set("game.settings", '{"sound":false}');
    expect(JSON.parse(mock.stored.get(DEFAULT_PLAYGAMA_STORAGE_KEY) as string)).toEqual({
      "game.profile": '{"level":9}',
      "game.settings": '{"sound":false}',
    });
    runtime.dispose();
  });

  it("refuses writes and reads while the read keeps failing", async () => {
    const saved = JSON.stringify({ "game.profile": '{"level":9}' });
    const mock = createMockBridge({ initialData: saved, getFailures: 2 });
    const runtime = createPlaygamaRuntime({ bridge: mock.bridge });
    if (!runtime) throw new Error("Expected runtime");

    await runtime.initialize();
    await expect(runtime.storage.set("game.profile", "{}")).rejects.toThrow("storage unavailable");
    await expect(runtime.storage.get("game.profile")).resolves.toBe('{"level":9}');
    expect(mock.stored.get(DEFAULT_PLAYGAMA_STORAGE_KEY)).toBe(saved);
    runtime.dispose();
  });

  it("treats an unreadable stored bundle as a failed read instead of an empty save", async () => {
    const mock = createMockBridge({ initialData: "{not json" });
    const runtime = createPlaygamaRuntime({ bridge: mock.bridge });
    if (!runtime) throw new Error("Expected runtime");

    await runtime.initialize();
    await expect(runtime.storage.set("game.profile", "{}")).rejects.toThrow("not valid JSON");
    expect(mock.stored.get(DEFAULT_PLAYGAMA_STORAGE_KEY)).toBe("{not json");
    runtime.dispose();
  });

  it("surfaces an oversized bundle to the caller and stops retrying it", async () => {
    const mock = createMockBridge();
    const setSpy = vi.spyOn(mock.bridge.storage, "set");
    const onError = vi.fn();
    const runtime = createPlaygamaRuntime({ bridge: mock.bridge, onError });
    if (!runtime) throw new Error("Expected runtime");
    await runtime.initialize();

    await runtime.storage.set("small", "ok");
    expect(setSpy).toHaveBeenCalledTimes(1);

    await expect(runtime.storage.set("big", "x".repeat(MAX_PLAYGAMA_SAVE_BYTES))).rejects.toThrow(
      "1 MiB",
    );
    expect(onError).toHaveBeenCalledWith("playgama.storage.limit", expect.any(Error));
    await runtime.storage.flush();
    await runtime.storage.flush();
    expect(setSpy).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledTimes(1);

    // Shrinking the bundle makes it persistable again.
    await runtime.storage.remove("big");
    expect(setSpy).toHaveBeenCalledTimes(2);
    expect(JSON.parse(mock.stored.get(DEFAULT_PLAYGAMA_STORAGE_KEY) as string)).toEqual({
      small: "ok",
    });
    runtime.dispose();
  });

  it("resolves showInterstitial after the hard cap when an ad opens but never closes", async () => {
    const mock = createMockBridge();
    const runtime = createPlaygamaRuntime({
      bridge: mock.bridge,
      adStartTimeoutMs: 30,
      adMaxDurationMs: 120,
    });
    if (!runtime) throw new Error("Expected runtime");

    await runtime.initialize();
    let resolved = false;
    const adDone = runtime.showInterstitial("stuck").then(() => {
      resolved = true;
    });
    await Promise.resolve();
    expect(mock.showInterstitialSpy).toHaveBeenCalledWith("stuck");
    mock.emitAd("interstitial_state_changed", "opened");
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(resolved).toBe(false);
    await adDone;
    expect(resolved).toBe(true);
    runtime.dispose();
  });
});
