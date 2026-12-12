import {
  createAudioManager,
  createFakeAudioContext,
  createHaptics,
  createMemoryAdapter,
  createMotion,
  createRouter,
  type DisplayConfig,
  type FakeContext,
  injectKitStyles,
  type MemoryAdapter,
  type Router,
  type ShareContent,
  type ShareResult,
} from "@web-games/kit";
import { type ComponentChild, render } from "preact";
import { act } from "preact/test-utils";
import { vi } from "vitest";
import { createAnnouncer } from "../../src/a11y/announcer";
import { App } from "../../src/app/App";
import { AppContext, type AppEnv, type Timing } from "../../src/app/AppContext";
import type { Routes } from "../../src/app/routes";
import { createFeedback, type FeedbackEvent } from "../../src/feedback/feedback";
import { type AppIconApi, appIconApi } from "../../src/native/appIcon";
import type { OnlineServices } from "../../src/online/service";
import { defaultSave } from "../../src/save/defaults";
import type { ChessSave } from "../../src/save/types";
import { createServices } from "../../src/services";
import { injectGameStyles } from "../../src/theme/styles";
import { unconfiguredOnline } from "./online";
import type { RouteSpec } from "./route";

export type { RouteSpec } from "./route";

export const TODAY = new Date(2026, 11, 10, 12, 0, 0);
export const TODAY_KEY = "2026-12-10";

export interface FakeLifecycle {
  onPause(fn: () => void): () => void;
  onResume(fn: () => void): () => void;
  onBack(handler: () => boolean, options?: { onExit?: () => void }): () => void;
  pause(): void;
  resume(): void;
  pressBack(): void;
  setupDisplay(config?: DisplayConfig): Promise<void>;
  /** Every display set-up the app asked for (the native status bar follows the theme). */
  readonly displays: DisplayConfig[];
}

export const fakeLifecycle = (): FakeLifecycle => {
  const pauses = new Set<() => void>();
  const resumes = new Set<() => void>();
  const displays: DisplayConfig[] = [];
  let back: { handler: () => boolean; onExit?: (() => void) | undefined } | null = null;
  return {
    onPause: (fn) => {
      pauses.add(fn);
      return () => void pauses.delete(fn);
    },
    onResume: (fn) => {
      resumes.add(fn);
      return () => void resumes.delete(fn);
    },
    onBack: (handler, options) => {
      back = { handler, onExit: options?.onExit };
      return () => {
        back = null;
      };
    },
    pause: () => {
      for (const fn of [...pauses]) fn();
    },
    resume: () => {
      for (const fn of [...resumes]) fn();
    },
    displays,
    setupDisplay: async (config = {}) => void displays.push(config),
    pressBack: () => {
      if (back === null) return;
      if (!back.handler()) back.onExit?.();
    },
  };
};

export interface TestEnvOptions {
  readonly save?: ((base: ChessSave) => ChessSave) | undefined;
  readonly route?: RouteSpec | undefined;
  readonly now?: Date | undefined;
  readonly adapter?: MemoryAdapter | undefined;
  readonly wait?: ((ms: number) => Promise<void>) | undefined;
  readonly time?: TestTime | undefined;
  readonly online?: OnlineServices | undefined;
  readonly appIcons?: AppIconApi | undefined;
}

export interface TestEnv {
  readonly env: AppEnv;
  readonly context: FakeContext;
  readonly adapter: MemoryAdapter;
  readonly lifecycle: FakeLifecycle;
  readonly router: Router<Routes>;
  readonly shares: ShareContent[];
  readonly exits: number[];
  readonly events: FeedbackEvent[];
  readonly buzzes: string[];
  readonly waits: number[];
  readonly time: TestTime;
  readonly animate: ReturnType<typeof vi.fn>;
}

export const installAnimate = (): ReturnType<typeof vi.fn> => {
  const animate = vi.fn(() => ({ finished: Promise.resolve(), cancel: () => undefined }));
  Object.defineProperty(Element.prototype, "animate", {
    value: animate,
    configurable: true,
    writable: true,
  });
  return animate;
};

export const removeAnimate = (): void => {
  Reflect.deleteProperty(Element.prototype, "animate");
};

export interface TestTime {
  now: number;
  readonly timers: Set<() => void>;
  advance(ms: number): Promise<void>;
}

export const createTestTime = (start = 1234567): TestTime => {
  const time: TestTime = {
    now: start,
    timers: new Set(),
    async advance(ms) {
      time.now += ms;
      await act(() => {
        for (const run of [...time.timers]) run();
      });
      await flush();
    },
  };
  return time;
};

export const instantTiming = (
  waits: number[] = [],
  wait?: Timing["wait"],
  time: TestTime = createTestTime(),
): Timing => ({
  aiDelayMs: () => 0,
  replyDelayMs: 0,
  solutionStepMs: 0,
  wait:
    wait ??
    (async (ms) => {
      waits.push(ms);
    }),
  nowMs: () => time.now,
  every: (run) => {
    time.timers.add(run);
    return () => void time.timers.delete(run);
  },
});

export const createTestEnv = async (options: TestEnvOptions = {}): Promise<TestEnv> => {
  const adapter = options.adapter ?? createMemoryAdapter();
  const now = options.now ?? TODAY;
  const services = createServices({ adapter, clock: () => now, delayMs: 0 });
  await services.start();
  if (options.save) {
    const next = options.save(defaultSave());
    services.store.update(() => next);
    await services.settings.load();
  }
  const animate = installAnimate();
  const router = createRouter<Routes>("home");
  if (options.route) {
    const { name, ...rest } = options.route as { name: keyof Routes; params?: unknown };
    (router.reset as (n: string, p?: unknown) => void)(name, rest.params);
  }
  const lifecycle = fakeLifecycle();
  const context = createFakeAudioContext();
  const audio = createAudioManager({
    createContext: () => context,
    fetchBuffer: async (url) => new ArrayBuffer(url.length),
  });
  const buzzes: string[] = [];
  const haptics = createHaptics({
    driver: {
      name: "recording",
      impact: (style) => void buzzes.push(`impact:${style}`),
      notification: (kind) => void buzzes.push(`notification:${kind}`),
      selection: () => void buzzes.push("selection"),
    },
  });
  const feedback = createFeedback({ audio, haptics, pulse: (run) => run() });
  const events: FeedbackEvent[] = [];
  feedback.subscribe((event) => void events.push(event));
  const shares: ShareContent[] = [];
  const exits: number[] = [];
  const waits: number[] = [];
  const time = options.time ?? createTestTime();
  const online = options.online ?? unconfiguredOnline(adapter, () => time.now);
  const env: AppEnv = {
    services,
    online,
    router,
    motion: createMotion(() => services.settings.effectiveReducedMotion(false)),
    lifecycle,
    audio,
    haptics,
    feedback,
    appIcons: options.appIcons ?? appIconApi,
    announcer: createAnnouncer(),
    timing: instantTiming(waits, options.wait, time),
    share: async (content): Promise<ShareResult> => {
      shares.push(content);
      return { path: "clipboard", ok: true, cancelled: false };
    },
    boot: async (onProgress) => {
      onProgress(1);
    },
    exitApp: () => void exits.push(1),
  };
  return {
    env,
    context,
    adapter,
    lifecycle,
    router,
    shares,
    exits,
    events,
    buzzes,
    waits,
    time,
    animate,
  };
};

export interface Mounted {
  readonly container: HTMLElement;
  unmount(): void;
}

export const flush = async (times = 4): Promise<void> => {
  for (let i = 0; i < times; i++) {
    await act(async () => {
      await Promise.resolve();
    });
  }
};

const attach = async (vnode: ComponentChild): Promise<Mounted> => {
  injectKitStyles();
  injectGameStyles();
  const container = document.createElement("div");
  document.body.appendChild(container);
  await act(() => render(vnode, container));
  await flush();
  return {
    container,
    unmount: () => {
      render(null, container);
      container.remove();
    },
  };
};

export const mountApp = (env: AppEnv): Promise<Mounted> => attach(<App env={env} />);

export const mountWithEnv = (env: AppEnv, vnode: ComponentChild): Promise<Mounted> =>
  attach(<AppContext.Provider value={env}>{vnode}</AppContext.Provider>);

export const click = async (el: Element | null): Promise<void> => {
  if (!el) throw new Error("click target missing");
  await act(() => {
    el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  });
  await flush();
};

export const byText = (root: ParentNode, selector: string, text: string): HTMLElement | null =>
  Array.from(root.querySelectorAll<HTMLElement>(selector)).find((el) =>
    (el.textContent ?? "").includes(text),
  ) ?? null;

export const pressKey = async (
  target: Element | Document,
  key: string,
  init: KeyboardEventInit = {},
): Promise<void> => {
  await act(() => {
    target.dispatchEvent(
      new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init }),
    );
  });
  await flush();
};
