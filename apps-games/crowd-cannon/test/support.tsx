import { createMemoryAdapter, createRouter } from "@web-games/kit";
import { render } from "preact";
import { act } from "preact/test-utils";
import { vi } from "vitest";
import { createAnnouncer } from "../src/a11y/announcer";
import { App } from "../src/app/App";
import type { AppEnv } from "../src/app/AppContext";
import type { Routes } from "../src/app/routes";
import type { ArenaHandle, MountArena } from "../src/arena/types";
import type { Feedback } from "../src/feedback/feedback";
import { createServices } from "../src/save/services";

export const stubHandle = (): ArenaHandle => ({
  canvas: document.createElement("canvas"),
  configure: vi.fn(),
  begin: vi.fn(),
  events: vi.fn(),
  draw: vi.fn(),
  stats: () => ({ glims: 0, enemies: 0, effects: 0 }),
  destroy: vi.fn(),
});

const silent: Feedback = {
  emit: vi.fn(),
  music: vi.fn(),
  preload: async () => undefined,
};

export interface Harness {
  readonly env: AppEnv;
  readonly container: HTMLElement;
  readonly mount: ReturnType<typeof vi.fn>;
  unmount(): void;
}

/** Mounts the whole app with fakes (memory storage, stub arena, no audio) and waits for the home screen. */
export const mountApp = async (
  stored: Record<string, string> = {},
  mount: MountArena = async () => stubHandle(),
): Promise<Harness> => {
  const spy = vi.fn(mount);
  const env: AppEnv = {
    services: createServices({ adapter: createMemoryAdapter(stored) }),
    router: createRouter<Routes>("boot"),
    lifecycle: {
      onPause: () => () => undefined,
      onBack: () => () => undefined,
      onResume: () => () => undefined,
    },
    audio: {
      syncSettings: vi.fn(),
      suspend: async () => undefined,
      resume: async () => undefined,
      installUnlock: () => () => undefined,
    },
    haptics: { syncSettings: vi.fn() },
    feedback: silent,
    announcer: createAnnouncer(),
    mount: spy,
    frames: () => () => undefined,
    systemReducedMotion: () => false,
    showPerf: false,
  };
  const container = document.createElement("div");
  document.body.appendChild(container);
  await act(() => {
    render(<App env={env} />, container);
  });
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
  return {
    env,
    container,
    mount: spy,
    unmount: () => {
      render(null, container);
      container.remove();
    },
  };
};

export const click = async (root: Element, text: string | RegExp): Promise<void> => {
  const buttons = [...root.querySelectorAll<HTMLElement>("button")];
  const hit = buttons.find((b) => {
    const label = (b.getAttribute("aria-label") ?? b.textContent ?? "").trim();
    return typeof text === "string" ? label === text : text.test(label);
  });
  if (!hit) throw new Error(`no button "${String(text)}"`);
  await act(() => {
    hit.click();
  });
};
