import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPlayablesRuntime } from "./runtime";
import { createPlayablesStorageAdapter, MAX_PLAYABLES_SAVE_BYTES } from "./storage";
import type { PlayablesApi } from "./types";

interface Deferred<T> {
  readonly promise: Promise<T>;
  resolve(value: T): void;
  reject(error: unknown): void;
}

function deferred<T>(): Deferred<T> {
  let resolve = (_value: T): void => undefined;
  let reject = (_error: unknown): void => undefined;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

function createApi(data = "") {
  let stored = data;
  let audioEnabled = true;
  let pause: (() => void) | undefined;
  let resume: (() => void) | undefined;
  let audioChange: ((enabled: boolean) => void) | undefined;
  const calls: string[] = [];
  const api: PlayablesApi = {
    IN_PLAYABLES_ENV: true,
    game: {
      firstFrameReady: vi.fn(() => calls.push("firstFrameReady")),
      gameReady: vi.fn(() => calls.push("gameReady")),
      loadData: vi.fn(async () => stored),
      saveData: vi.fn(async (value) => {
        stored = value;
        calls.push("saveData");
      }),
    },
    system: {
      isAudioEnabled: vi.fn(() => audioEnabled),
      onAudioEnabledChange: vi.fn((listener) => {
        audioChange = listener;
        return () => {
          audioChange = undefined;
        };
      }),
      onPause: vi.fn((listener) => {
        pause = listener;
        return () => {
          pause = undefined;
        };
      }),
      onResume: vi.fn((listener) => {
        resume = listener;
        return () => {
          resume = undefined;
        };
      }),
    },
  };
  return {
    api,
    calls,
    get stored() {
      return stored;
    },
    emitAudio(enabled: boolean) {
      audioEnabled = enabled;
      audioChange?.(enabled);
    },
    emitPause() {
      pause?.();
    },
    emitResume() {
      resume?.();
    },
  };
}

describe("Playables storage adapter", () => {
  it("round-trips multiple StorageAdapter keys through one cloud save", async () => {
    const first = createApi();
    const adapter = createPlayablesStorageAdapter("lantern-loops", first.api.game);
    await adapter.ready();
    await adapter.set("lantern.profile", '{"v":1}');
    await adapter.set("lantern.settings", '{"v":2}');
    await adapter.flush();

    const second = createPlayablesStorageAdapter("lantern-loops", {
      ...first.api.game,
      loadData: async () => first.stored,
    });
    await second.ready();
    expect(await second.get("lantern.profile")).toBe('{"v":1}');
    expect(await second.get("lantern.settings")).toBe('{"v":2}');
    expect(first.api.game.saveData).toHaveBeenCalledTimes(2);
  });

  it("waits for loadData before saving and blocks writes when loading fails", async () => {
    const loading = deferred<string>();
    const api = createApi();
    api.api.game.loadData = vi.fn(() => loading.promise);
    const adapter = createPlayablesStorageAdapter("drop-fuse", api.api.game);
    const write = adapter.set("drop-fuse.profile", "value");
    expect(api.api.game.saveData).not.toHaveBeenCalled();
    loading.resolve("");
    await write;
    expect(api.api.game.saveData).toHaveBeenCalledOnce();

    const failed = createApi();
    failed.api.game.loadData = vi.fn(async () => Promise.reject(new Error("load failed")));
    const blocked = createPlayablesStorageAdapter("drop-fuse", failed.api.game);
    await expect(blocked.set("key", "value")).rejects.toThrow("load failed");
    await expect(blocked.flush()).rejects.toThrow("load failed");
    expect(failed.api.game.saveData).not.toHaveBeenCalled();
  });

  it("serializes saves and flush waits for the queued cloud writes", async () => {
    const api = createApi();
    const firstSave = deferred<void>();
    const originalSave = api.api.game.saveData;
    api.api.game.saveData = vi.fn(async (value) => {
      await firstSave.promise;
      await originalSave(value);
    });
    const adapter = createPlayablesStorageAdapter("lost-parcel-desk", api.api.game);
    await adapter.ready();
    const first = adapter.set("profile", "one");
    const second = adapter.set("settings", "two");
    const flushed = adapter.flush();
    await vi.waitFor(() => expect(api.api.game.saveData).toHaveBeenCalledOnce());
    let didFlush = false;
    void flushed.then(() => {
      didFlush = true;
    });
    firstSave.resolve();
    await Promise.all([first, second, flushed]);
    expect(didFlush).toBe(true);
    expect(api.api.game.saveData).toHaveBeenCalledTimes(2);
  });

  it("preserves malformed prior cloud data as an in-envelope backup", async () => {
    const api = createApi("not-json");
    const adapter = createPlayablesStorageAdapter("drop-fuse", api.api.game);
    await adapter.ready();
    expect(await adapter.get("missing")).toBeNull();
    await adapter.set("profile", "new");
    const envelope = JSON.parse(api.stored) as { backup: string; entries: Record<string, string> };
    expect(envelope.backup).toBe("not-json");
    expect(envelope.entries.profile).toBe("new");
  });

  it("does not downgrade a newer save envelope", async () => {
    const api = createApi(JSON.stringify({ format: "web-games-playables", version: 2 }));
    const adapter = createPlayablesStorageAdapter("drop-fuse", api.api.game);
    await expect(adapter.ready()).rejects.toThrow("newer than supported");
    await expect(adapter.set("key", "value")).rejects.toThrow("newer than supported");
    expect(api.api.game.saveData).not.toHaveBeenCalled();
  });

  it("rejects oversized envelopes and serializes malformed surrogates safely", async () => {
    const api = createApi();
    const adapter = createPlayablesStorageAdapter("drop-fuse", api.api.game);
    await adapter.ready();
    const envelopeSize = new TextEncoder().encode(
      JSON.stringify({
        format: "web-games-playables",
        version: 1,
        gameId: "drop-fuse",
        entries: { large: "" },
      }),
    ).byteLength;
    const valueAtLimit = "x".repeat(MAX_PLAYABLES_SAVE_BYTES - envelopeSize);
    await expect(adapter.set("large", valueAtLimit)).rejects.toThrow("exceeds");
    expect(api.api.game.saveData).not.toHaveBeenCalled();
    await adapter.set("surrogate", "\ud800");
    expect(api.stored).not.toContain("\ud800");
    expect(
      new TextDecoder("utf-8", { fatal: true }).decode(new TextEncoder().encode(api.stored)),
    ).toBe(api.stored);
    const underLimitApi = createApi();
    const underLimit = createPlayablesStorageAdapter("drop-fuse", underLimitApi.api.game);
    await underLimit.ready();
    await expect(
      underLimit.set("large", "x".repeat(MAX_PLAYABLES_SAVE_BYTES - envelopeSize - 1)),
    ).resolves.toBeUndefined();
  });
});

describe("Playables runtime", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("enforces first frame, cloud load and interactive readiness order", async () => {
    const load = deferred<string>();
    const fake = createApi();
    fake.api.game.loadData = vi.fn(() => load.promise);
    const runtime = createPlayablesRuntime({ gameId: "lantern-loops", api: fake.api });
    expect(() => runtime.gameReady()).toThrow("firstFrameReady");
    runtime.firstFrameReady();
    expect(() => runtime.gameReady()).toThrow("cloud save must load");
    load.resolve("");
    await runtime.adapter.ready();
    runtime.gameReady();
    runtime.gameReady();
    expect(fake.calls).toEqual(["firstFrameReady", "gameReady"]);
    runtime.dispose();
  });

  it("uses SDK pause and resume without registering page visibility listeners", async () => {
    const fake = createApi();
    const addEventListener = vi.spyOn(document, "addEventListener");
    const runtime = createPlayablesRuntime({ gameId: "lost-parcel-desk", api: fake.api });
    const states: boolean[] = [];
    const paused = vi.fn();
    const resumed = vi.fn();
    runtime.subscribePaused((value) => states.push(value));
    runtime.lifecycle.onPause(paused);
    runtime.lifecycle.onResume(resumed);
    expect(addEventListener).not.toHaveBeenCalledWith("visibilitychange", expect.any(Function));
    fake.emitPause();
    expect(runtime.paused).toBe(true);
    expect(paused).toHaveBeenCalledOnce();
    fake.emitResume();
    expect(runtime.paused).toBe(false);
    expect(resumed).toHaveBeenCalledOnce();
    expect(states).toEqual([false, true, false]);
    runtime.dispose();
    fake.emitPause();
    expect(runtime.paused).toBe(false);
  });

  it("waits for async pause listeners before flushing saves", async () => {
    const fake = createApi();
    const runtime = createPlayablesRuntime({ gameId: "drop-fuse", api: fake.api });
    const listener = deferred<void>();
    runtime.lifecycle.onPause(async () => {
      await listener.promise;
      await runtime.adapter.set("profile", "saved");
    });
    fake.emitPause();
    await Promise.resolve();
    expect(fake.api.game.saveData).not.toHaveBeenCalled();
    listener.resolve();
    await vi.waitFor(() => expect(fake.calls).toContain("saveData"));
    runtime.dispose();
  });

  it("binds current and changing YouTube audio settings and removes targets", () => {
    const fake = createApi();
    fake.emitAudio(false);
    const runtime = createPlayablesRuntime({ gameId: "lantern-loops", api: fake.api });
    const target = { setSystemAudioEnabled: vi.fn() };
    const unbind = runtime.bindAudio([target]);
    expect(target.setSystemAudioEnabled).toHaveBeenLastCalledWith(false);
    fake.emitAudio(true);
    expect(target.setSystemAudioEnabled).toHaveBeenLastCalledWith(true);
    unbind();
    fake.emitAudio(false);
    expect(target.setSystemAudioEnabled).toHaveBeenCalledTimes(2);
    runtime.dispose();
  });
});
