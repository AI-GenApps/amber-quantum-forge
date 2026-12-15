import type { PlayablesApi } from "@web-games/kit";
import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";

function button(root: HTMLElement, label: string): HTMLButtonElement {
  const found = [...root.querySelectorAll<HTMLButtonElement>("button")].find(
    (element) => element.textContent?.replace(/\s+/g, " ").trim() === label,
  );
  if (!found) throw new Error(`No button named ${label}`);
  return found;
}

function cloudEnvelope(): string {
  return JSON.stringify({
    format: "web-games-playables",
    version: 1,
    gameId: "drop-fuse",
    entries: {},
  });
}

let root: HTMLElement | null = null;

afterEach(() => {
  if (root) render(null, root);
  root?.remove();
  root = null;
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe("Drop & Fuse YouTube Playables wiring", () => {
  it("waits for cloud saves, avoids external features, and pauses game input", async () => {
    const writes: string[] = [];
    let pause: (() => void) | undefined;
    let resume: (() => void) | undefined;
    let firstFrameWasVisible = false;
    let gameReadyWasInteractive = false;
    root = document.createElement("div");
    root.id = "app";
    document.body.append(root);
    const api: PlayablesApi = {
      IN_PLAYABLES_ENV: true,
      game: {
        loadData: vi.fn(async () => cloudEnvelope()),
        saveData: vi.fn(async (data) => void writes.push(data)),
        firstFrameReady: vi.fn(() => {
          firstFrameWasVisible = root?.querySelector('[data-screen="boot"]') !== null;
        }),
        gameReady: vi.fn(() => {
          gameReadyWasInteractive = root?.querySelector('[data-screen="onboarding"]') !== null;
        }),
      },
      system: {
        isAudioEnabled: () => false,
        onAudioEnabledChange: () => () => undefined,
        onPause: (listener) => {
          pause = listener;
          return () => {
            pause = undefined;
          };
        },
        onResume: (listener) => {
          resume = listener;
          return () => {
            resume = undefined;
          };
        },
      },
    };
    vi.stubEnv("MODE", "youtube");
    vi.stubGlobal("ytgame", api);
    const localRead = vi.spyOn(localStorage, "getItem");
    const localWrite = vi.spyOn(localStorage, "setItem");
    const visibilityListener = vi.spyOn(document, "addEventListener");
    const network = vi.spyOn(globalThis, "fetch");

    await act(async () => {
      await import("../src/main");
    });
    await vi.waitFor(() => expect(api.game.gameReady).toHaveBeenCalledTimes(1));
    expect(firstFrameWasVisible).toBe(true);
    expect(gameReadyWasInteractive).toBe(true);
    expect(writes).toHaveLength(0);
    expect(localRead).not.toHaveBeenCalled();
    expect(localWrite).not.toHaveBeenCalled();
    expect(network).not.toHaveBeenCalled();
    expect(visibilityListener).not.toHaveBeenCalledWith("visibilitychange", expect.any(Function));

    const app = root.querySelector(".df-app");
    await act(() => button(root as HTMLElement, "Skip").click());
    await vi.waitFor(() => expect(root?.querySelector('[data-screen="home"]')).not.toBeNull());
    await act(() => button(root as HTMLElement, "Settings").click());
    expect(root.querySelector('[data-testid="account-entry"]')).toBeNull();
    expect(root.textContent).not.toContain("Gameplay statistics");
    const back = root.querySelector('button[aria-label="Go back"]') as HTMLButtonElement | null;
    if (!back) throw new Error("No back button on settings screen");
    await act(() => back.click());
    await act(() => button(root as HTMLElement, "New game").click());
    await vi.waitFor(() => expect(root?.querySelector('[data-screen="game"]')).not.toBeNull());

    await act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "3", bubbles: true }));
    });
    expect(root.querySelector('[data-testid="moves"]')?.textContent).toBe("1");
    pause?.();
    await vi.waitFor(() => expect(app?.getAttribute("data-playables-paused")).toBe("true"));
    expect((app as HTMLElement | null)?.inert).toBe(true);
    await vi.waitFor(() => expect(writes.length).toBeGreaterThan(0));
    await act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "4", bubbles: true }));
    });
    expect(root.querySelector('[data-testid="moves"]')?.textContent).toBe("1");
    resume?.();
    await vi.waitFor(() => expect(app?.getAttribute("data-playables-paused")).toBe("false"));
    expect((app as HTMLElement | null)?.inert).toBe(false);
  });
});
