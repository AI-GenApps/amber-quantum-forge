import { createMemoryAdapter } from "@web-games/kit";
import { core, emptySave, SAVE_VERSION } from "@web-games/tide-tiles-core";
import { describe, expect, it } from "vitest";
import { defaultMeta, metaSchema, parseMeta, UNDO_LIMIT } from "../src/save/meta";
import { saveSchema } from "../src/save/schema";
import { createSlot } from "../src/save/store";
import { createServices } from "../src/services";

describe("core save slot", () => {
  it("round trips through storage after a flush", async () => {
    const adapter = createMemoryAdapter();
    const slot = createSlot(adapter, saveSchema, 0);
    await slot.load();
    slot.update((s) => ({ ...s, bestScore: 512, gamesPlayed: 3, daily: { "2026-12-12": 90 } }));
    await slot.flush();
    const again = createSlot(adapter, saveSchema, 0);
    const loaded = await again.load();
    expect(loaded.status).toBe("loaded");
    expect(loaded.data).toMatchObject({
      bestScore: 512,
      gamesPlayed: 3,
      daily: { "2026-12-12": 90 },
    });
    expect(core.validateSave(loaded.data).ok).toBe(true);
  });

  it("recovers from corrupt data with a fresh save and keeps a backup", async () => {
    const adapter = createMemoryAdapter({ "tide-tiles.save": "{ not json" });
    const slot = createSlot(adapter, saveSchema, 0);
    const result = await slot.load();
    expect(result.status).toBe("recovered");
    expect(result.data).toEqual(emptySave());
    expect(await adapter.get("tide-tiles.save.corrupt")).toBe("{ not json");
  });

  it("rejects a save whose values are out of range", async () => {
    const bad = { v: SAVE_VERSION, data: { ...emptySave(), bestTier: 99 } };
    const slot = createSlot(
      createMemoryAdapter({ "tide-tiles.save": JSON.stringify(bad) }),
      saveSchema,
      0,
    );
    expect((await slot.load()).status).toBe("recovered");
  });

  it("drops an unreplayable saved run instead of losing the whole save", async () => {
    const broken = { ...emptySave(), bestScore: 77, run: { seed: 5, moves: "AAAAAAAAAAAAAAAA" } };
    const slot = createSlot(
      createMemoryAdapter({ "tide-tiles.save": JSON.stringify({ v: SAVE_VERSION, data: broken }) }),
      saveSchema,
      0,
    );
    const { data } = await slot.load();
    expect(data.bestScore).toBe(77);
    expect(data.run).toBeNull();
  });

  it("autosaves shortly after a change without an explicit flush", async () => {
    const adapter = createMemoryAdapter();
    const slot = createSlot(adapter, saveSchema, 5);
    slot.update((s) => ({ ...s, gamesPlayed: 1 }));
    expect(await adapter.get("tide-tiles.save")).toBeNull();
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(await adapter.get("tide-tiles.save")).toContain('"gamesPlayed":1');
  });
});

describe("device meta", () => {
  it("repairs bad fields from defaults", () => {
    expect(parseMeta({ onboarded: "yes", undosLeft: 99, dailyRun: { date: "nope" } })).toEqual(
      defaultMeta(),
    );
    expect(parseMeta(null)).toBeNull();
    expect(parseMeta({ colourBlind: true, undosLeft: 1 })).toMatchObject({
      colourBlind: true,
      undosLeft: 1,
    });
    expect(metaSchema.defaults().undosLeft).toBe(UNDO_LIMIT);
  });
});

describe("settings persistence", () => {
  it("keeps every switch across a restart", async () => {
    const adapter = createMemoryAdapter();
    const first = createServices({ adapter, delayMs: 0 });
    await first.start();
    await first.settings.set({
      sound: false,
      haptics: false,
      reducedMotion: true,
      highContrast: true,
    });
    first.meta.update((m) => ({ ...m, colourBlind: true, showNumbers: true, onboarded: true }));
    await first.flush();

    const second = createServices({ adapter, delayMs: 0 });
    await second.start();
    expect(second.settings.get()).toMatchObject({
      sound: false,
      haptics: false,
      reducedMotion: true,
      highContrast: true,
    });
    expect(second.settingsView.get().sound).toBe(false);
    expect(second.meta.get()).toMatchObject({
      colourBlind: true,
      showNumbers: true,
      onboarded: true,
    });
  });

  it("reset progress clears scores but keeps settings and the intro flag", async () => {
    const adapter = createMemoryAdapter();
    const services = createServices({ adapter, delayMs: 0 });
    await services.start();
    await services.settings.set({ sound: false });
    services.save.update((s) => ({ ...s, bestScore: 900, gamesPlayed: 4 }));
    services.meta.update((m) => ({ ...m, onboarded: true, colourBlind: true }));
    await services.resetProgress();
    await services.flush();
    expect(services.save.get()).toEqual(emptySave());
    expect(services.meta.get()).toMatchObject({ onboarded: true, colourBlind: true });
    expect(services.settings.get().sound).toBe(false);
  });
});
