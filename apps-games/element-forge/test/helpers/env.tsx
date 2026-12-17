import {
  createHaptics,
  createMemoryAdapter,
  type HapticsDriver,
  type StorageAdapter,
} from "@web-games/kit";
import { type ComponentChild, render } from "preact";
import { act } from "preact/test-utils";
import { App } from "../../src/app/App";
import type { AppEnv } from "../../src/app/AppContext";
import { createEnv, type EnvOptions } from "../../src/app/env";

export const DAY = "2026-12-13";
export const NOW = new Date(`${DAY}T10:00:00Z`);

export interface TestEnv {
  readonly env: AppEnv;
  readonly adapter: StorageAdapter;
  readonly impacts: string[];
  readonly shared: { title?: string; text?: string }[];
  clock: { now: Date };
}

export const createTestEnv = (
  options: EnvOptions & { readonly clock?: { now: Date } } = {},
): TestEnv => {
  const adapter = options.adapter ?? createMemoryAdapter();
  const impacts: string[] = [];
  const shared: { title?: string; text?: string }[] = [];
  const driver: HapticsDriver = {
    name: "test",
    impact: (style) => void impacts.push(`impact:${style}`),
    notification: (kind) => void impacts.push(`notify:${kind}`),
    selection: () => void impacts.push("selection"),
  };
  const clock = options.clock ?? { now: NOW };
  const env = createEnv({
    adapter,
    now: () => clock.now,
    // The online queue drops a daily older than DAILY_SUBMIT_WINDOW_DAYS against this clock, so it
    // must follow the same fixed day as `now`, not the wall clock the suite happens to run on.
    nowMs: () => clock.now.getTime(),
    randomSeed: () => 4242,
    sfxEnabled: false,
    onlineEnv: {},
    systemReducedMotion: () => false,
    haptics: createHaptics({ driver }),
    share: async (content) => {
      shared.push(content);
      return { path: "clipboard", ok: true, cancelled: false };
    },
    ...options,
  });
  return { env, adapter, impacts, shared, clock };
};

export interface Mounted {
  readonly container: HTMLElement;
  unmount(): void;
}

export const flush = (ms = 0): Promise<void> =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });

export const mountApp = async (env: AppEnv): Promise<Mounted> => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const vnode: ComponentChild = <App env={env} />;
  await act(() => render(vnode, container));
  await flush(5);
  await flush(5);
  return {
    container,
    unmount: () => {
      render(null, container);
      container.remove();
    },
  };
};

export const byText = (root: ParentNode, selector: string, text: string): HTMLElement => {
  const found = [...root.querySelectorAll<HTMLElement>(selector)].find((element) =>
    element.textContent?.includes(text),
  );
  if (!found) throw new Error(`no ${selector} with text "${text}"`);
  return found;
};

export const click = async (element: Element | null): Promise<void> => {
  if (!element) throw new Error("click target is missing");
  await act(() => {
    (element as HTMLElement).click();
  });
  await flush(5);
};

export const press = async (key: string): Promise<void> => {
  await act(() => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  });
  await flush(2);
};

export const KEY_OF = ["ArrowUp", "ArrowRight", "ArrowDown", "ArrowLeft"] as const;

/** The grid the board shows now, from the labelled tiles (absorbed ones are aria-hidden). */
export const shownTiles = (root: ParentNode): string[] =>
  [...root.querySelectorAll<HTMLElement>('.ef-tile[role="img"]:not([aria-hidden])')]
    .map((tile) => tile.getAttribute("aria-label") ?? "")
    .sort();

export const resetDom = (): void => {
  document.body.replaceChildren();
  document.head.querySelector("#ef-game-styles")?.remove();
};
