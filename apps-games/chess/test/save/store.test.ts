import { createMemoryAdapter, type StorageAdapter } from "@web-games/kit";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defaultSave } from "../../src/save/schema";
import { AUTOSAVE_DELAY_MS, createChessStore } from "../../src/save/store";
import { SAVE_KEY } from "../../src/save/types";

const stored = (adapter: { entries: Map<string, string> }) =>
  JSON.parse(adapter.entries.get(SAVE_KEY) ?? "null") as {
    v: number;
    data: Record<string, unknown>;
  } | null;

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("first run and round trip", () => {
  it("loads defaults when nothing is stored", async () => {
    const adapter = createMemoryAdapter();
    const store = createChessStore(adapter);
    const result = await store.load();
    expect(result.status).toBe("fresh");
    expect(store.get()).toEqual(defaultSave());
    expect(adapter.entries.size).toBe(0);
  });

  it("saves a change and reads it back in a new store", async () => {
    const adapter = createMemoryAdapter();
    const first = createChessStore(adapter);
    await first.load();
    first.update((save) => ({
      ...save,
      onboardingDone: true,
      rating: { ...save.rating, rating: 950, peak: 950 },
    }));
    await first.flush();
    expect(stored(adapter)?.v).toBe(2);
    const second = createChessStore(adapter);
    const result = await second.load();
    expect(result.status).toBe("loaded");
    expect(second.get().onboardingDone).toBe(true);
    expect(second.get().rating.rating).toBe(950);
  });
});

describe("debounced autosave", () => {
  it("writes once after the delay however many updates arrive", async () => {
    const adapter = createMemoryAdapter();
    const set = vi.spyOn(adapter, "set");
    const store = createChessStore(adapter);
    await store.load();
    for (let move = 1; move <= 10; move++) {
      store.update((save) => ({ ...save, rating: { ...save.rating, ratedGames: move } }));
      await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS - 50);
    }
    expect(set).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS);
    expect(set).toHaveBeenCalledTimes(1);
    expect(stored(adapter)?.data.rating).toMatchObject({ ratedGames: 10 });
  });

  it("does not write when nothing changed", async () => {
    const adapter = createMemoryAdapter();
    const set = vi.spyOn(adapter, "set");
    const store = createChessStore(adapter);
    await store.load();
    await store.flush();
    await vi.advanceTimersByTimeAsync(5000);
    expect(set).not.toHaveBeenCalled();
  });

  it("flush writes immediately and cancels the pending timer", async () => {
    const adapter = createMemoryAdapter();
    const set = vi.spyOn(adapter, "set");
    const store = createChessStore(adapter);
    await store.load();
    store.update((save) => ({ ...save, onboardingDone: true }));
    await store.flush();
    expect(set).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS * 3);
    expect(set).toHaveBeenCalledTimes(1);
  });

  it("honours a custom delay", async () => {
    const adapter = createMemoryAdapter();
    const store = createChessStore(adapter, { delayMs: 50 });
    await store.load();
    store.update((save) => ({ ...save, onboardingDone: true }));
    await vi.advanceTimersByTimeAsync(60);
    expect(stored(adapter)?.data.onboardingDone).toBe(true);
  });
});

describe("listeners", () => {
  it("notifies on update, load and reset and stops after unsubscribe", async () => {
    const store = createChessStore(createMemoryAdapter());
    const seen: boolean[] = [];
    const off = store.subscribe((save) => seen.push(save.onboardingDone));
    await store.load();
    store.update((save) => ({ ...save, onboardingDone: true }));
    await store.reset();
    expect(seen).toEqual([false, true, false]);
    off();
    store.update((save) => ({ ...save, onboardingDone: true }));
    expect(seen).toHaveLength(3);
    await store.flush();
  });
});

describe("storage failures", () => {
  const failing = (
    base: ReturnType<typeof createMemoryAdapter>,
    fail: () => boolean,
  ): StorageAdapter => ({
    ...base,
    set: async (key, value) => {
      if (fail()) throw new Error("QuotaExceededError");
      await base.set(key, value);
    },
  });

  it("does not throw on a quota error, reports it and retries on the next change", async () => {
    const base = createMemoryAdapter();
    let full = true;
    const store = createChessStore(failing(base, () => full));
    await store.load();
    store.update((save) => ({ ...save, onboardingDone: true }));
    await expect(store.flush()).resolves.toBeUndefined();
    expect(String(store.lastError())).toContain("QuotaExceededError");
    expect(store.get().onboardingDone).toBe(true);
    expect(base.entries.has(SAVE_KEY)).toBe(false);
    full = false;
    await store.flush();
    expect(store.lastError()).toBeNull();
    expect(stored(base)?.data.onboardingDone).toBe(true);
  });

  it("survives a timer-driven write that fails", async () => {
    const base = createMemoryAdapter();
    const store = createChessStore(failing(base, () => true));
    await store.load();
    store.update((save) => ({ ...save, onboardingDone: true }));
    await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS + 10);
    expect(store.lastError()).not.toBeNull();
  });

  it("falls back to defaults when reading throws", async () => {
    const base = createMemoryAdapter({ [SAVE_KEY]: "{}" });
    const store = createChessStore({
      ...base,
      get: async () => {
        throw new Error("blocked");
      },
    });
    const result = await store.load();
    expect(result.reason).toBe("read-failed");
    expect(store.get()).toEqual(defaultSave());
  });

  it("returns defaults from reset even when the write fails", async () => {
    const store = createChessStore(failing(createMemoryAdapter(), () => true));
    await store.load();
    store.update((save) => ({ ...save, onboardingDone: true }));
    const fresh = await store.reset();
    expect(fresh).toEqual(defaultSave());
    expect(store.lastError()).not.toBeNull();
  });
});

describe("reset", () => {
  it("restores the defaults, persists them and drops a pending write", async () => {
    const adapter = createMemoryAdapter();
    const store = createChessStore(adapter);
    await store.load();
    store.update((save) => ({
      ...save,
      onboardingDone: true,
      rating: { rating: 1500, ratedGames: 40, peak: 1500 },
    }));
    await store.flush();
    store.update((save) => ({ ...save, onboardingDone: true }));
    const fresh = await store.reset();
    expect(fresh).toEqual(defaultSave());
    expect(store.get()).toEqual(defaultSave());
    await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS * 2);
    expect(stored(adapter)?.data).toEqual(JSON.parse(JSON.stringify(defaultSave())));
    expect(store.lastError()).toBeNull();
  });
});
