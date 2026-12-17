import type { ArcadeOnline, OnlineConfig } from "@web-games/arcade-online";
import {
  createHaptics,
  createMemoryAdapter,
  createMotion,
  createRouter,
  type Haptics,
  type MemoryAdapter,
  type Router,
  type ShareContent,
  type ShareResult,
} from "@web-games/kit";
import { legalMoves, type Move } from "@web-games/tide-tiles-core";
import { render } from "preact";
import { act } from "preact/test-utils";
import { createAnnouncer } from "../../src/a11y/announcer";
import { App } from "../../src/app/App";
import type { AppEnv, Timing } from "../../src/app/AppContext";
import { createBoot } from "../../src/app/boot";
import type { Routes } from "../../src/app/routes";
import { createFeedback, type FeedbackEvent } from "../../src/feedback/feedback";
import { createSession, type Session } from "../../src/game/session";
import { createOnline, type OnlineOptions, onlineHooks } from "../../src/online/online";
import { createServices, type Services } from "../../src/services";
import { injectGameStyles } from "../../src/theme/styles";

/** 2026-12-13 noon UTC. */
export const TODAY_ISO = "2026-12-13";
export const START = new Date(Date.UTC(2026, 11, 13, 12, 0, 0));

export interface FakeTimers extends Timing {
  advance(ms: number): void;
  pending(): number;
}

export const createFakeTimers = (): FakeTimers => {
  let now = 0;
  const tasks = new Set<{ at: number; run: () => void }>();
  return {
    after(ms, run) {
      const task = { at: now + ms, run };
      tasks.add(task);
      return () => void tasks.delete(task);
    },
    advance(ms) {
      now += ms;
      for (const task of [...tasks]) {
        if (task.at <= now && tasks.delete(task)) task.run();
      }
    },
    pending: () => tasks.size,
  };
};

export interface FakeLifecycle {
  onPause(fn: () => void): () => void;
  onResume(fn: () => void): () => void;
  onBack(handler: () => boolean, options?: { onExit?: () => void }): () => void;
  setupDisplay(): Promise<void>;
  pause(): void;
  pressBack(): void;
}

const fakeLifecycle = (): FakeLifecycle => {
  const pauses = new Set<() => void>();
  let back: { handler: () => boolean; onExit?: (() => void) | undefined } | null = null;
  return {
    onPause: (fn) => {
      pauses.add(fn);
      return () => void pauses.delete(fn);
    },
    onResume: () => () => undefined,
    onBack: (handler, options) => {
      back = { handler, onExit: options?.onExit };
      return () => {
        back = null;
      };
    },
    setupDisplay: async () => undefined,
    pause: () => {
      for (const fn of [...pauses]) fn();
    },
    pressBack: () => {
      if (back !== null && !back.handler()) back.onExit?.();
    },
  };
};

/** What a build without any VITE_* variable reads: online play off. */
export const NO_ONLINE: OnlineConfig = { apiBase: "", firebase: null, fakeAuth: false };

export interface TestEnv {
  readonly env: AppEnv;
  readonly online: ArcadeOnline;
  readonly adapter: MemoryAdapter;
  readonly services: Services;
  readonly session: Session;
  readonly router: Router<Routes>;
  readonly timers: FakeTimers;
  readonly lifecycle: FakeLifecycle;
  readonly events: FeedbackEvent[];
  readonly buzzes: string[];
  readonly shares: ShareContent[];
  readonly clock: { now: Date };
}

export interface TestEnvOptions {
  readonly adapter?: MemoryAdapter;
  readonly now?: Date;
  readonly seed?: number;
  /** Online wiring; by default the config is empty, so the online UI is off. */
  readonly online?: OnlineOptions;
}

export const createTestEnv = (options: TestEnvOptions = {}): TestEnv => {
  const adapter = options.adapter ?? createMemoryAdapter();
  const clock = { now: options.now ?? START };
  const services = createServices({
    adapter,
    now: () => clock.now,
    seed: () => options.seed ?? 4242,
    delayMs: 0,
  });
  // The online daily queue drops a result older than DAILY_SUBMIT_WINDOW_DAYS against its clock,
  // so that clock must follow the same fixed day as `now`, not the wall clock the suite runs on.
  const online = createOnline(services, {
    config: NO_ONLINE,
    now: () => clock.now.getTime(),
    ...options.online,
  });
  const hooks = onlineHooks(online);
  const timers = createFakeTimers();
  const events: FeedbackEvent[] = [];
  const buzzes: string[] = [];
  const shares: ShareContent[] = [];
  const haptics: Haptics = createHaptics({
    driver: {
      name: "test",
      impact: (style) => void buzzes.push(`impact:${style}`),
      notification: (kind) => void buzzes.push(`notify:${kind}`),
      selection: () => undefined,
    },
  });
  const feedback = createFeedback({ synth: { play: () => undefined }, haptics });
  const announcer = createAnnouncer();
  const reducedMotion = (): boolean => services.settings.effectiveReducedMotion(false);
  const session = createSession({
    services,
    reduced: reducedMotion,
    after: timers.after,
    emit: (event) => {
      events.push(event);
      feedback.emit(event);
    },
    say: announcer.say,
    onRunEnded: hooks.runEnded,
  });
  const router = createRouter<Routes>("boot");
  const lifecycle = fakeLifecycle();
  const env: AppEnv = {
    services,
    online,
    session,
    router,
    motion: createMotion(true),
    lifecycle,
    synth: {
      play: () => undefined,
      setEnabled: () => undefined,
      suspend: () => undefined,
      resume: () => undefined,
    },
    haptics,
    feedback,
    announcer,
    timing: timers,
    reducedMotion,
    share: async (content): Promise<ShareResult> => {
      shares.push(content);
      return { path: "clipboard", ok: true, cancelled: false };
    },
    boot: createBoot(services, online),
    exitApp: () => undefined,
  };
  return {
    env,
    online,
    adapter,
    services,
    session,
    router,
    timers,
    lifecycle,
    events,
    buzzes,
    shares,
    clock,
  };
};

export const flush = async (): Promise<void> => {
  await act(async () => {
    for (let i = 0; i < 4; i += 1) await new Promise<void>((resolve) => setTimeout(resolve, 0));
  });
};

export interface Mounted {
  readonly container: HTMLElement;
  unmount(): void;
}

/** Renders the whole app and waits for boot (which lands on onboarding or home). */
export const mountApp = async (env: AppEnv): Promise<Mounted> => {
  injectGameStyles();
  const container = document.createElement("div");
  document.body.appendChild(container);
  await act(() => render(<App env={env} />, container));
  await flush();
  return {
    container,
    unmount: () => {
      render(null, container);
      container.remove();
    },
  };
};

export const go = async <K extends keyof Routes>(
  router: Router<Routes>,
  name: K,
  ...params: Routes[K] extends undefined ? [] : [Routes[K]]
): Promise<void> => {
  await act(() => (router.reset as (n: K, ...p: unknown[]) => void)(name, ...params));
  await flush();
};

export const byText = (root: ParentNode, selector: string, text: string): HTMLElement => {
  const found = [...root.querySelectorAll<HTMLElement>(selector)].find((el) =>
    (el.textContent ?? "").includes(text),
  );
  if (!found) throw new Error(`no ${selector} with text "${text}"`);
  return found;
};

export const click = async (el: Element): Promise<void> => {
  await act(() => (el as HTMLElement).click());
  await flush();
};

export const button = (root: ParentNode, name: string): HTMLButtonElement => {
  const found = [...root.querySelectorAll<HTMLButtonElement>("button")].find(
    (el) => el.getAttribute("aria-label") === name || (el.textContent ?? "").trim() === name,
  );
  if (!found) throw new Error(`no button "${name}"`);
  return found;
};

/** Swipes with the first legal direction until the game is over; returns the number of swipes. */
export const playToEnd = (session: Session): number => {
  let count = 0;
  for (;;) {
    const view = session.view.get();
    if (view === null || view.over) return count;
    const move = legalMoves(view.state)[0] as Move | undefined;
    if (move === undefined || !session.swipe(move)) return count;
    count += 1;
  }
};
