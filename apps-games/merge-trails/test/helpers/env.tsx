import {
  createMemoryAdapter,
  createRouter,
  type MemoryAdapter,
  type ShareContent,
  type ShareResult,
} from "@web-games/kit";
import { render } from "preact";
import { act } from "preact/test-utils";
import { vi } from "vitest";
import { createAnnouncer } from "../../src/a11y/announcer";
import { App } from "../../src/app/App";
import type { AppEnv } from "../../src/app/AppContext";
import type { Routes } from "../../src/app/routes";
import type { FeedbackEvent } from "../../src/feedback/feedback";
import { createOnline, type OnlineOptions } from "../../src/online";
import { type Clock, createServices } from "../../src/services";
import { injectGameStyles } from "../../src/theme/styles";

/** 2026-12-13 12:00 UTC. */
export const NOON = Date.UTC(2026, 11, 13, 12, 0, 0);
export const TODAY = "2026-12-13";
export const DAY = 86_400_000;

export interface TestClock extends Clock {
  ms: number;
  value: number;
}

export interface TestEnv {
  readonly env: AppEnv;
  readonly adapter: MemoryAdapter;
  readonly clock: TestClock;
  readonly events: FeedbackEvent[];
  readonly shared: ShareContent[];
  readonly audio: { sound: boolean; music: boolean };
  readonly exited: { count: number };
  pressBack(): void;
  pause(): void;
}

export interface Options {
  readonly adapter?: MemoryAdapter;
  readonly now?: number;
  readonly reducedSystem?: boolean;
  readonly random?: number;
  /** Online wiring; by default it is not configured (no env), like a build without .env. */
  readonly online?: Partial<OnlineOptions>;
}

export const createTestEnv = (options: Options = {}): TestEnv => {
  const adapter = options.adapter ?? createMemoryAdapter();
  const clock: TestClock = {
    ms: options.now ?? NOON,
    value: options.random ?? 0.37,
    now() {
      return clock.ms;
    },
    random() {
      return clock.value;
    },
  };
  const events: FeedbackEvent[] = [];
  const shared: ShareContent[] = [];
  const audio = { sound: true, music: true };
  const exited = { count: 0 };
  let back: { handler: () => boolean; onExit?: (() => void) | undefined } | null = null;
  const pauses = new Set<() => void>();
  const services = createServices({ adapter, clock });
  const env: AppEnv = {
    services,
    online: createOnline(services, {
      fetch: async () => {
        throw new TypeError("offline");
      },
      now: () => clock.ms,
      ...options.online,
    }),
    router: createRouter<Routes>("boot"),
    lifecycle: {
      onPause: (fn) => {
        pauses.add(fn);
        return () => void pauses.delete(fn);
      },
      onResume: () => () => undefined,
      onBack: (handler, opts) => {
        back = { handler, onExit: opts?.onExit };
        return () => {
          back = null;
        };
      },
    },
    audio: {
      syncSettings: (next) => void Object.assign(audio, next),
      suspend: async () => undefined,
      resume: async () => undefined,
      installUnlock: () => () => undefined,
    },
    haptics: { syncSettings: () => undefined },
    feedback: { emit: (event) => void events.push(event), preload: async () => undefined },
    announcer: createAnnouncer(),
    share: vi.fn(async (content: ShareContent): Promise<ShareResult> => {
      shared.push(content);
      return { path: "clipboard", ok: true, cancelled: false };
    }),
    exitApp: () => {
      exited.count += 1;
    },
    systemReducedMotion: () => options.reducedSystem ?? false,
  };
  return {
    env,
    adapter,
    clock,
    events,
    shared,
    audio,
    exited,
    pressBack: () => {
      const current = back;
      if (current && !current.handler()) current.onExit?.();
    },
    pause: () => {
      for (const fn of [...pauses]) fn();
    },
  };
};

export interface Mounted {
  readonly container: HTMLElement;
  unmount(): void;
}

/** Lets pending promises and timers (boot, saves) finish inside `act`. */
export const settle = async (): Promise<void> => {
  await act(async () => {
    for (let i = 0; i < 5; i += 1) await Promise.resolve();
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
};

export const mountApp = async (env: AppEnv): Promise<Mounted> => {
  injectGameStyles();
  const container = document.createElement("div");
  document.body.appendChild(container);
  await act(async () => {
    render(<App env={env} />, container);
  });
  await settle();
  return {
    container,
    unmount: () => {
      render(null, container);
      container.remove();
    },
  };
};

export const byText = (root: ParentNode, label: string, selector = "button"): HTMLElement | null =>
  Array.from(root.querySelectorAll<HTMLElement>(selector)).find((el) =>
    (el.textContent ?? "").includes(label),
  ) ?? null;

export const byLabel = (root: ParentNode, label: string): HTMLElement | null =>
  root.querySelector<HTMLElement>(`[aria-label="${label}"]`);

export const click = async (element: Element | null): Promise<void> => {
  if (!element) throw new Error("nothing to click");
  await act(async () => {
    element.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  });
  await settle();
};

export const press = async (key: string, init: KeyboardEventInit = {}): Promise<void> => {
  await act(async () => {
    window.dispatchEvent(
      new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init }),
    );
  });
};

export const screenName = (root: ParentNode): string | null =>
  root.querySelector("[data-screen]")?.getAttribute("data-screen") ?? null;

/** Past onboarding, on the home screen. */
export const skipOnboarding = async (mounted: Mounted): Promise<void> => {
  await click(byText(mounted.container, "Skip"));
};

export const liveText = (root: ParentNode): string =>
  root.querySelector("[data-live-region]")?.textContent ?? "";
