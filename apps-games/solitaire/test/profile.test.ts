import { createMemoryAdapter } from "@web-games/kit";
import { defaultSave } from "@web-games/solitaire-core";
import { describe, expect, it } from "vitest";
import { createProfileStore } from "../src/state/profile";

describe("profile store", () => {
  it("persists settings and reloads them", async () => {
    const adapter = createMemoryAdapter();
    const first = createProfileStore(adapter);
    expect(await first.load()).toBe("fresh");
    first.update((save) => ({
      ...save,
      settings: { ...save.settings, leftHanded: true, largeIndex: true, klondikeDraw: 3 },
      onboardingDone: true,
    }));
    await first.flush();

    const second = createProfileStore(adapter);
    expect(await second.load()).toBe("loaded");
    expect(second.get().settings).toMatchObject({
      leftHanded: true,
      largeIndex: true,
      klondikeDraw: 3,
    });
    expect(second.get().onboardingDone).toBe(true);
  });

  it("notifies subscribers and stops after unsubscribe", async () => {
    const store = createProfileStore(createMemoryAdapter());
    const seen: boolean[] = [];
    const stop = store.subscribe((save) => seen.push(save.settings.sound));
    store.update((save) => ({ ...save, settings: { ...save.settings, sound: false } }));
    stop();
    store.update((save) => ({ ...save, settings: { ...save.settings, sound: true } }));
    expect(seen).toEqual([false]);
  });

  it("recovers from a corrupt save without throwing and keeps a backup", async () => {
    const adapter = createMemoryAdapter();
    await adapter.set("solitaire.profile", "{not json");
    const store = createProfileStore(adapter);
    expect(await store.load()).toBe("recovered");
    expect(store.get()).toEqual(defaultSave());
    expect(await adapter.get("solitaire.profile.corrupt")).toBe("{not json");
  });

  it("clamps locked cosmetics when loading and keeps stats of a damaged settings block", async () => {
    const adapter = createMemoryAdapter();
    await adapter.set(
      "solitaire.profile",
      JSON.stringify({
        v: 2,
        data: {
          settings: { tableTheme: "walnut-dusk", cardBack: "constellation", sound: "loud" },
          stats: { "klondike-d1": { played: 4, won: 3 } },
        },
      }),
    );
    const store = createProfileStore(adapter);
    await store.load();
    expect(store.get().settings.tableTheme).toBe("lamplit-teal");
    expect(store.get().settings.cardBack).toBe("brass-lattice");
    expect(store.get().settings.sound).toBe(true);
    expect(store.get().stats["klondike-d1"]?.won).toBe(3);
  });

  it("resets to a fresh profile", async () => {
    const adapter = createMemoryAdapter();
    const store = createProfileStore(adapter);
    await store.load();
    store.update((save) => ({ ...save, onboardingDone: true }));
    await store.reset();
    expect(store.get().onboardingDone).toBe(false);
  });
});
