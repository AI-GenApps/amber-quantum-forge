import type { PlayablesApi } from "@web-games/kit";
import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";

interface Deferred<T> {
  readonly promise: Promise<T>;
  resolve(value: T): void;
}

function deferred<T>(): Deferred<T> {
  let resolve = (_value: T): void => undefined;
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise;
  });
  return { promise, resolve };
}

function settingsButton(root: HTMLElement, name: string): HTMLButtonElement {
  const button = [...root.querySelectorAll<HTMLButtonElement>("button")].find(
    (candidate) => candidate.textContent?.replace(/\s+/g, " ").trim() === name,
  );
  if (!button) throw new Error(`No button named ${name}`);
  return button;
}

function cloudEnvelope(): string {
  return JSON.stringify({
    format: "web-games-playables",
    version: 1,
    gameId: "lost-parcel-desk",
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
});

describe("Lost Parcel Desk YouTube Playables wiring", () => {
  it("waits for cloud data, persists settings to YouTube, and pauses the app surface", async () => {
    const load = deferred<string>();
    const events: string[] = [];
    const writes: string[] = [];
    let pause: (() => void) | undefined;
    let resume: (() => void) | undefined;
    let cloudLoaded = false;
    let firstFrameWasVisible = false;
    let gameReadyWasInteractive = false;
    root = document.createElement("div");
    root.id = "app";
    document.body.append(root);
    const api: PlayablesApi = {
      IN_PLAYABLES_ENV: true,
      game: {
        loadData: vi.fn(() => {
          events.push("loadData");
          return load.promise;
        }),
        saveData: vi.fn(async (data) => {
          if (!cloudLoaded) events.push("saveBeforeLoad");
          events.push("saveData");
          writes.push(data);
        }),
        firstFrameReady: vi.fn(() => {
          events.push("firstFrameReady");
          firstFrameWasVisible = root?.querySelector('[data-route="boot"]') !== null;
        }),
        gameReady: vi.fn(() => {
          events.push("gameReady");
          gameReadyWasInteractive = root?.querySelector('[data-route="home"]') !== null;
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
    vi.stubGlobal(
      "Image",
      class {
        onerror: ((event: Event) => unknown) | null = null;
        set src(_value: string) {
          queueMicrotask(() => this.onerror?.(new Event("error")));
        }
      },
    );
    const visibilityListener = vi.spyOn(document, "addEventListener");
    const localRead = vi.spyOn(localStorage, "getItem");
    const localWrite = vi.spyOn(localStorage, "setItem");

    await act(async () => {
      await import("../src/main");
    });
    await vi.waitFor(() => expect(events).toContain("firstFrameReady"));
    expect(firstFrameWasVisible).toBe(true);
    expect(events).not.toContain("gameReady");
    expect(writes).toEqual([]);
    expect(visibilityListener).not.toHaveBeenCalledWith("visibilitychange", expect.any(Function));

    load.resolve(cloudEnvelope());
    cloudLoaded = true;
    await vi.waitFor(() => expect(events).toContain("gameReady"));
    expect(events.indexOf("firstFrameReady")).toBeLessThan(events.indexOf("gameReady"));
    expect(events).not.toContain("saveBeforeLoad");
    expect(gameReadyWasInteractive).toBe(true);

    await act(() => settingsButton(root as HTMLElement, "Settings").click());
    const soundToggle = [...root.querySelectorAll<HTMLButtonElement>('[role="switch"]')].find(
      (button) => button.textContent?.includes("Sound"),
    );
    expect(soundToggle).toBeDefined();
    const previousWrites = writes.length;
    await act(() => soundToggle?.click());
    await vi.waitFor(() => expect(writes.length).toBeGreaterThan(previousWrites));
    const lastEnvelope = JSON.parse(writes.at(-1) ?? "{}") as {
      entries?: Record<string, string>;
    };
    const savedSettings = JSON.parse(
      lastEnvelope.entries?.["lost-parcel-desk.settings"] ?? "{}",
    ) as {
      data?: { sound?: boolean };
    };
    expect(savedSettings.data?.sound).toBe(false);
    expect(localRead).not.toHaveBeenCalled();
    expect(localWrite).not.toHaveBeenCalled();

    pause?.();
    await vi.waitFor(() =>
      expect(root?.querySelector(".lp-app")?.getAttribute("data-playables-paused")).toBe("true"),
    );
    expect((root?.querySelector(".lp-app") as HTMLElement | null)?.inert).toBe(true);
    resume?.();
    await vi.waitFor(() =>
      expect(root?.querySelector(".lp-app")?.getAttribute("data-playables-paused")).toBe("false"),
    );
    expect((root?.querySelector(".lp-app") as HTMLElement | null)?.inert).toBe(false);
  });
});
