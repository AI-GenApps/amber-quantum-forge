import { describe, expect, it, vi } from "vitest";
import {
  getSteamDesktop,
  isSteamDesktop,
  quitDesktopApp,
  readSteamCloudFile,
  type SteamDesktopBridge,
  toggleDesktopFullscreen,
  unlockSteamAchievement,
  writeSteamCloudFile,
} from "../src/steam";

function createMockBridge(): SteamDesktopBridge {
  return {
    isDesktop: true,
    getStatus: vi.fn(async () => ({
      appId: 480,
      mode: "offline-fallback" as const,
      steamAvailable: false,
      playerName: null,
      fallbackReason: null,
    })),
    unlockAchievement: vi.fn(async () => true),
    cloudRead: vi.fn(async () => '{"level":4}'),
    cloudWrite: vi.fn(async () => true),
    cloudDelete: vi.fn(async () => true),
    activateOverlay: vi.fn(async () => true),
    toggleFullscreen: vi.fn(async () => true),
    isFullscreen: vi.fn(async () => false),
    quit: vi.fn(async () => undefined),
  };
}

describe("steam desktop bridge", () => {
  it("returns safe no-op fallbacks outside Electron", async () => {
    expect(getSteamDesktop({})).toBeNull();
    expect(isSteamDesktop({})).toBe(false);
    expect(await unlockSteamAchievement("ach_1", {})).toBe(false);
    expect(await readSteamCloudFile("save.json", {})).toBeNull();
    expect(await writeSteamCloudFile("save.json", "{}", {})).toBe(false);
    expect(await toggleDesktopFullscreen({})).toBe(false);
    expect(await quitDesktopApp({})).toBe(false);
  });

  it("delegates calls when window.steamDesktop is present", async () => {
    const bridge = createMockBridge();
    const scope = { steamDesktop: bridge };

    expect(isSteamDesktop(scope)).toBe(true);
    expect(await unlockSteamAchievement("ach_1", scope)).toBe(true);
    expect(await readSteamCloudFile("save.json", scope)).toBe('{"level":4}');
    expect(await writeSteamCloudFile("save.json", '{"level":5}', scope)).toBe(true);
    expect(await toggleDesktopFullscreen(scope)).toBe(true);
    expect(await quitDesktopApp(scope)).toBe(true);

    expect(bridge.unlockAchievement).toHaveBeenCalledWith("ach_1");
    expect(bridge.cloudWrite).toHaveBeenCalledWith("save.json", '{"level":5}');
    expect(bridge.quit).toHaveBeenCalledOnce();
  });
});
