import { createMemoryAdapter } from "@web-games/kit";
import { afterEach, describe, expect, it } from "vitest";
import {
  DEFAULT_SETTINGS,
  SETTINGS_KEY,
  sanitizeSettings,
} from "../../two-player-shared/src/shell/settings";
import { click, type Harness, mountApp, settle } from "./helpers";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

const switchState = (host: HTMLElement, label: string) =>
  [...host.querySelectorAll("[role='switch']")]
    .find((s) => s.textContent?.includes(label))
    ?.getAttribute("aria-checked");

const openSettings = async (adapter = createMemoryAdapter()) => {
  app = await mountApp({ adapter });
  click(app.host.querySelector("[data-testid='open-settings']"));
  await settle();
  return app;
};

describe("settings", () => {
  it("starts from the defaults", async () => {
    const { host } = await openSettings();
    expect(switchState(host, "Sound")).toBe("true");
    expect(switchState(host, "Haptics")).toBe("true");
    expect(switchState(host, "Reduced motion")).toBe("false");
    click(host.querySelector("[data-testid='settings-performance']"));
    await settle();
    expect(host.querySelector("[data-testid='fps-60']")?.getAttribute("aria-pressed")).toBe("true");
  });

  it("saves each change to storage at once and restores it in a new session", async () => {
    const adapter = createMemoryAdapter();
    const first = await openSettings(adapter);
    click(
      [...first.host.querySelectorAll("[role='switch']")].find((s) =>
        s.textContent?.includes("Sound"),
      ),
    );
    click(
      [...first.host.querySelectorAll("[role='switch']")].find((s) =>
        s.textContent?.includes("Reduced motion"),
      ),
    );
    click(first.host.querySelector("[data-testid='settings-performance']"));
    await settle();
    click(first.host.querySelector("[data-testid='fps-30']"));
    await settle();
    expect(JSON.parse((await adapter.get(SETTINGS_KEY)) ?? "{}").data).toEqual({
      theme: "pop",
      sound: false,
      haptics: true,
      reducedMotion: true,
      fpsCap: 30,
    });
    document.body.replaceChildren();
    const second = await openSettings(adapter);
    expect(switchState(second.host, "Sound")).toBe("false");
    expect(switchState(second.host, "Reduced motion")).toBe("true");
    click(second.host.querySelector("[data-testid='settings-performance']"));
    await settle();
    expect(second.host.querySelector("[data-testid='fps-30']")?.getAttribute("aria-pressed")).toBe(
      "true",
    );
    expect(second.host.querySelector(".duo-app")?.classList.contains("duo-reduced")).toBe(true);
  });

  it("preserves old settings and validates appearance", () => {
    for (const theme of [undefined, null, 42, "classic", {}])
      expect(sanitizeSettings({ theme, sound: false })).toEqual({
        ...DEFAULT_SETTINGS,
        theme: "pop",
        sound: false,
      });
    for (const theme of ["pop", "rush", "club", "puff", "byte"])
      expect(sanitizeSettings({ ...DEFAULT_SETTINGS, theme })).toEqual({
        ...DEFAULT_SETTINGS,
        theme,
      });
  });
  it("repairs damaged stored settings instead of crashing", () => {
    expect(sanitizeSettings(null)).toBeNull();
    expect(sanitizeSettings([])).toBeNull();
    expect(sanitizeSettings({ sound: "yes", fpsCap: 144, haptics: false })).toEqual({
      ...DEFAULT_SETTINGS,
      haptics: false,
    });
  });

  it("follows the system's reduced-motion preference too", async () => {
    app = await mountApp({ systemReducedMotion: () => true });
    expect(app.host.querySelector(".duo-app")?.classList.contains("duo-reduced")).toBe(true);
  });

  it("goes back to the home screen", async () => {
    const { host } = await openSettings();
    click(host.querySelector("[data-testid='settings-back']"));
    await settle();
    expect(host.querySelector("[data-screen='home']")).not.toBeNull();
  });
});
