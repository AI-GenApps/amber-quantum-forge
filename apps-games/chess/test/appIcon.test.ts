import { describe, expect, it, vi } from "vitest";
import {
  APP_ICON_IDS,
  type ChessAppIconPlugin,
  createAppIconApi,
  iconForAppTheme,
} from "../src/native/appIcon";

describe("native app icon adapter", () => {
  it("is available on iOS and gates plugin calls on web and Android", async () => {
    let platform = "ios";
    const plugin: ChessAppIconPlugin = {
      getIcon: vi.fn(async () => ({ supported: true, icon: "studio" })),
      setIcon: vi.fn(async ({ icon }) => ({ supported: true, icon })),
    };
    const api = createAppIconApi(() => platform, plugin);
    expect(api.isAvailable()).toBe(true);
    expect(await api.getIcon()).toEqual({ supported: true, icon: "studio" });

    platform = "web";
    expect(api.isAvailable()).toBe(false);
    expect(await api.getIcon()).toEqual({ supported: false, icon: "original" });
    expect(await api.setIcon({ icon: "paper" })).toEqual({
      supported: false,
      icon: "original",
    });
    platform = "android";
    expect(api.isAvailable()).toBe(false);
    expect(plugin.getIcon).toHaveBeenCalledTimes(1);
    expect(plugin.setIcon).not.toHaveBeenCalled();
  });

  it("accepts only the documented icon identifiers", () => {
    expect(APP_ICON_IDS).toEqual(["studio", "royal", "paper", "original", "tournament"]);
  });

  it("maps every app theme to its matching alternate icon", () => {
    expect([
      iconForAppTheme("midnight"),
      iconForAppTheme("shatranj"),
      iconForAppTheme("paper"),
      iconForAppTheme("tournament-hall"),
    ]).toEqual(["studio", "royal", "paper", "tournament"]);
  });
});
