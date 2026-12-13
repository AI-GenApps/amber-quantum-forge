import { createMemoryAdapter } from "@web-games/kit";
import { describe, expect, it } from "vitest";
import { createSettings, defaultAppSettings, parseAppSettings } from "../src/settings/settings";
import { applyAppearance, paletteFor } from "../src/theme/tokens";

describe("settings", () => {
  it("starts from the defaults", async () => {
    const settings = createSettings(createMemoryAdapter(), undefined, () => false);
    expect(await settings.load()).toEqual(defaultAppSettings());
    expect(settings.get().sound).toBe(true);
    expect(settings.get().directionPad).toBe(false);
  });

  it("persists every switch across a reload", async () => {
    const adapter = createMemoryAdapter();
    const first = createSettings(adapter, undefined, () => false);
    await first.load();
    for (const key of [
      "sound",
      "haptics",
      "reducedMotion",
      "highContrast",
      "colorBlind",
      "directionPad",
    ] as const) {
      await first.toggle(key);
    }
    const second = createSettings(adapter, undefined, () => false);
    const loaded = await second.load();
    expect(loaded.sound).toBe(false);
    expect(loaded.haptics).toBe(false);
    expect(loaded.reducedMotion).toBe(true);
    expect(loaded.highContrast).toBe(true);
    expect(loaded.colorBlind).toBe(true);
    expect(loaded.directionPad).toBe(true);
  });

  it("tells subscribers about a change", async () => {
    const settings = createSettings(createMemoryAdapter(), undefined, () => false);
    await settings.load();
    const seen: boolean[] = [];
    settings.signal.subscribe((value) => seen.push(value.highContrast));
    await settings.set({ highContrast: true });
    expect(seen).toEqual([true]);
  });

  it("combines the switch with the system reduced-motion preference", async () => {
    const calm = createSettings(createMemoryAdapter(), undefined, () => true);
    await calm.load();
    expect(calm.reducedMotion()).toBe(true);
    const normal = createSettings(createMemoryAdapter(), undefined, () => false);
    await normal.load();
    expect(normal.reducedMotion()).toBe(false);
    await normal.set({ reducedMotion: true });
    expect(normal.reducedMotion()).toBe(true);
  });

  it("repairs partial data and ignores junk", () => {
    expect(parseAppSettings({ sound: false, colorBlind: "yes" })).toEqual({
      ...defaultAppSettings(),
      sound: false,
    });
    expect(parseAppSettings(null)).toBeNull();
    expect(parseAppSettings([])).toBeNull();
  });

  it("picks the safe palette for high contrast or colour-blind mode", () => {
    expect(paletteFor({ highContrast: false, colorBlind: false })).toBe("honey");
    expect(paletteFor({ highContrast: true, colorBlind: false })).toBe("safe");
    expect(paletteFor({ highContrast: false, colorBlind: true })).toBe("safe");
  });

  it("writes the appearance onto the document root", () => {
    const root = document.createElement("div");
    applyAppearance({ highContrast: true, colorBlind: false }, true, root);
    expect(root.dataset.contrast).toBe("high");
    expect(root.dataset.palette).toBe("safe");
    expect(root.dataset.motion).toBe("reduced");
    expect(root.style.getPropertyValue("--wg-color-background")).toBe("#000000");
    applyAppearance({ highContrast: false, colorBlind: false }, false, root);
    expect(root.dataset.contrast).toBe("normal");
    expect(root.dataset.motion).toBe("full");
  });
});
