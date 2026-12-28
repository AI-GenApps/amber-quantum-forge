import { dailySeed } from "@web-games/drop-fuse-core";
import {
  createMemoryAdapter,
  createRouter,
  type MemoryAdapter,
  type PlayablesRuntime,
  type ShareContent,
  type ShareResult,
} from "@web-games/kit";
import { render } from "preact";
import { act } from "preact/test-utils";
import { vi } from "vitest";
import { createAnnouncer } from "../../src/a11y/announcer";
import { App } from "../../src/app/App";
import type { AppEnv } from "../../src/app/env";
import type { Routes } from "../../src/app/routes";
import { createFeedback, type FeedbackEvent } from "../../src/feedback/feedback";
import { createGameOnline } from "../../src/online/create";
import { createServices } from "../../src/state/services";
import { injectGameStyles } from "../../src/theme/styles";
import { CONFIGURED_ENV, FakeCloud } from "./cloud";

/** 2026-12-13 12:00 UTC. */
export const NOW = Date.UTC(2026, 11, 13, 12, 0, 0);
export const TODAY = "2026-12-13";
export const DAY_MS = 86_400_000;

export interface TestEnvOptions {
  readonly adapter?: MemoryAdapter;
  readonly now?: { value: number };
  readonly seed?: number;
  readonly reducedMotion?: boolean;
  /** "off": no `VITE_*` values (the default). "cloud": configured, talking to a `FakeCloud`. */
  readonly online?: "off" | "cloud";
  readonly playables?: PlayablesRuntime;
}

export interface TestEnv {
  readonly env: AppEnv;
  readonly adapter: MemoryAdapter;
  readonly clock: { value: number };
  readonly plays: Array<{ id: string; rate: number | undefined }>;
  readonly impacts: string[];
  readonly shares: ShareContent[];
  readonly events: FeedbackEvent[];
  readonly cloud: FakeCloud;
  /** Every network request the game made (always empty when online is off). */
  readonly requests: string[];
}

export const createTestEnv = (options: TestEnvOptions = {}): TestEnv => {
  const adapter = options.adapter ?? createMemoryAdapter();
  const clock = options.now ?? { value: NOW };
  const plays: TestEnv["plays"] = [];
  const impacts: string[] = [];
  const shares: ShareContent[] = [];
  const events: FeedbackEvent[] = [];
  const audio = {
    play: (id: string, o?: { rate?: number }) => {
      plays.push({ id, rate: o?.rate });
      return true;
    },
    syncSettings: vi.fn(),
    installUnlock: () => () => undefined,
    suspend: async () => undefined,
    resume: async () => undefined,
  };
  const haptics = {
    impact: (style: string) => void impacts.push(`impact:${style}`),
    notify: (kind: string) => void impacts.push(`notify:${kind}`),
    syncSettings: vi.fn(),
  };
  const cloud = new FakeCloud();
  cloud.seedOf = dailySeed;
  const requests: string[] = [];
  const services = createServices({
    adapter: options.playables?.adapter ?? adapter,
    now: () => clock.value,
    randomSeed: () => options.seed ?? 12345,
  });
  const feedback = createFeedback({ audio, haptics: haptics as never });
  const configured = options.online === "cloud";
  const online = createGameOnline({
    services,
    env: configured ? CONFIGURED_ENV : {},
    now: () => clock.value,
    fetch: (url, init) => {
      requests.push(`${init?.method ?? "GET"} ${url}`);
      return cloud.fetch(url, init);
    },
    ...(configured ? { identity: cloud.identity, linker: cloud.linker } : {}),
  });
  const env: AppEnv = {
    services,
    online,
    router: createRouter<Routes>("boot"),
    lifecycle: options.playables?.lifecycle ?? {
      onPause: () => () => undefined,
      onResume: () => () => undefined,
      onBack: () => () => undefined,
    },
    audio,
    haptics,
    feedback: {
      emit: (event, o) => {
        events.push(event);
        feedback.emit(event, o);
      },
    },
    announcer: createAnnouncer(),
    reducedMotion: () => options.reducedMotion ?? services.settings.effectiveReducedMotion(false),
    share: async (content): Promise<ShareResult> => {
      shares.push(content);
      return { path: "clipboard", ok: true, cancelled: false };
    },
    prepare: async () => undefined,
    version: "0.0.0-test",
    ...(options.playables ? { playables: options.playables } : {}),
  };
  return { env, adapter, clock, plays, impacts, shares, events, cloud, requests };
};

export interface Mounted {
  readonly container: HTMLElement;
  unmount(): void;
}

export const flush = async (times = 3): Promise<void> => {
  for (let i = 0; i < times; i += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
};

export const mountApp = async (env: AppEnv): Promise<Mounted> => {
  injectGameStyles();
  const container = document.createElement("div");
  document.body.appendChild(container);
  await act(async () => {
    render(<App env={env} />, container);
  });
  await flush(6);
  return {
    container,
    unmount: () => {
      render(null, container);
      container.remove();
    },
  };
};

export const click = async (element: Element | null): Promise<void> => {
  if (!element) throw new Error("nothing to click");
  await act(async () => {
    (element as HTMLElement).click();
  });
  await flush(2);
};

export const byText = (root: ParentNode, selector: string, text: string): HTMLElement | null =>
  [...root.querySelectorAll<HTMLElement>(selector)].find((el) =>
    (el.textContent ?? "").includes(text),
  ) ?? null;

export const screenName = (root: ParentNode): string | null =>
  root.querySelector("[data-screen]")?.getAttribute("data-screen") ?? null;

/** Boots the app past onboarding to the home screen. */
export const mountHome = async (test: TestEnv): Promise<Mounted> => {
  await test.env.services.start();
  test.env.services.finishOnboarding();
  return mountApp(test.env);
};

export const tapColumn = async (root: ParentNode, column: number): Promise<void> => {
  await click(root.querySelectorAll(".df-column")[column] ?? null);
};

/** Polls until `check` returns something truthy (real timers; the game's own delays are short). */
export const waitFor = async <T,>(
  check: () => T | null | undefined | false,
  ms = 2500,
): Promise<T> => {
  const end = Date.now() + ms;
  for (;;) {
    const value = check();
    if (value) return value;
    if (Date.now() > end) throw new Error("timed out waiting for the screen");
    await flush(1);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 25));
    });
  }
};

export const menuButton = (root: ParentNode): Element | null =>
  root.querySelector('button[aria-label="Menu"]');
