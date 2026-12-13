import { createMemoryAdapter } from "@web-games/kit";
import { describe, expect, it } from "vitest";
import { startClassic } from "../src/state/progress";
import { createSettings, defaultViewSettings } from "../src/state/settings";
import { createAppStore } from "../src/state/store";

describe("settings persistence", () => {
  it("starts from the defaults", async () => {
    const settings = createSettings(createMemoryAdapter(), "test");
    expect(await settings.load()).toEqual(defaultViewSettings);
  });

  it("keeps every switch across a restart", async () => {
    const adapter = createMemoryAdapter();
    const first = createSettings(adapter, "test");
    await first.load();
    await first.set({ sound: false });
    await first.set({ haptics: false, reducedMotion: true });
    await first.set({ highContrast: true });
    await first.set({ colorBlind: true });
    const second = createSettings(adapter, "test");
    expect(await second.load()).toEqual({
      sound: false,
      haptics: false,
      reducedMotion: true,
      highContrast: true,
      colorBlind: true,
    });
    await second.set({ colorBlind: false });
    const third = createSettings(adapter, "test");
    const loaded = await third.load();
    expect(loaded.colorBlind).toBe(false);
    expect(loaded.highContrast).toBe(true);
  });

  it("tells listeners when a setting changes", async () => {
    const settings = createSettings(createMemoryAdapter(), "test");
    await settings.load();
    const seen: boolean[] = [];
    settings.signal.subscribe((value) => seen.push(value.colorBlind));
    await settings.set({ colorBlind: true });
    expect(seen).toEqual([true]);
  });

  it("reduces motion when the system asks for it", async () => {
    const settings = createSettings(createMemoryAdapter(), "test", () => true);
    await settings.load();
    expect(settings.get().reducedMotion).toBe(false);
    expect(settings.effectiveReducedMotion()).toBe(true);
    const calm = createSettings(createMemoryAdapter(), "test", () => false);
    await calm.load();
    expect(calm.effectiveReducedMotion()).toBe(false);
    await calm.set({ reducedMotion: true });
    expect(calm.effectiveReducedMotion()).toBe(true);
  });

  it("recovers from damaged stored settings", async () => {
    const adapter = createMemoryAdapter();
    await adapter.set("test.prefs", "{not json");
    await adapter.set("test.settings", "[]");
    const settings = createSettings(adapter, "test");
    expect(await settings.load()).toEqual(defaultViewSettings);
  });
});

describe("app store", () => {
  it("writes every change through to storage and reads it back", async () => {
    const adapter = createMemoryAdapter();
    const store = createAppStore(adapter, "test");
    await store.start();
    store.update((save) => startClassic(save, 99));
    store.update((save) => ({ ...save, onboarded: true }));
    await store.flush();
    const reopened = createAppStore(adapter, "test");
    await reopened.start();
    expect(reopened.get().classic?.seed).toBe(99);
    expect(reopened.get().onboarded).toBe(true);
  });

  it("starts fresh and keeps a backup when the stored save is corrupt", async () => {
    const adapter = createMemoryAdapter();
    await adapter.set("test.app", JSON.stringify({ v: 1, data: { profile: "bad" } }));
    const store = createAppStore(adapter, "test");
    await store.start();
    expect(store.get().classic).toBeNull();
    expect(store.get().profile.games).toBe(0);
    expect(await adapter.get("test.app.corrupt")).not.toBeNull();
  });
});
