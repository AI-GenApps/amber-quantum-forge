import { createMemoryAdapter, createRng, type StorageAdapter } from "@web-games/kit";
import { type Clock, createManualClock, type ManualClock } from "@web-games/two-player-core";
import { render } from "preact";
import { App } from "../src/app";
import type { LocalEntry as GameEntry } from "../src/catalog";
import type { FrameScheduler } from "../src/loop";
import { type BootOptions, bootServices } from "../src/shell/boot";
import type { AppServices } from "../src/shell/services";

export interface Harness {
  services: AppServices;
  host: HTMLElement;
  adapter: StorageAdapter;
  clock: ManualClock;
  audioPlayed: string[];
  buzzed: string[];
  /** Runs `count` display frames of 1/60 s each through the injected scheduler. */
  frames(count: number): void;
  pause(): void;
  resume(): void;
  back(): boolean;
}

/** Waits long enough for Preact to flush effects (they run after the next frame). */
export const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 30));

export const click = (el: Element | null | undefined): void => {
  if (!el) throw new Error("element not found");
  (el as HTMLElement).click();
};

/** Boots the app on a memory adapter with fake audio, haptics and lifecycle, and manual frames. */
export const mountApp = async (
  options: Partial<Pick<BootOptions, "games" | "sandbox" | "systemReducedMotion">> & {
    adapter?: StorageAdapter;
  } = {},
): Promise<Harness> => {
  await Promise.all([
    import("../src/shell/Home"),
    import("../src/shell/PlayScreen"),
    import("../src/shell/PreGame"),
    import("../src/shell/SettingsScreen"),
    import("../src/shell/ScoreScreen"),
    import("../src/shell/FavouritesScreen"),
  ]);
  const adapter = options.adapter ?? createMemoryAdapter();
  const audioPlayed: string[] = [];
  const buzzed: string[] = [];
  const pauseListeners = new Set<() => void>();
  const resumeListeners = new Set<() => void>();
  const clock = createManualClock(0);
  let pending: (() => void) | null = null;
  const schedule: FrameScheduler = (callback) => {
    pending = callback;
    return () => {
      if (pending === callback) pending = null;
    };
  };
  const services = await bootServices({
    adapter,
    audio: {
      play: (id) => {
        audioPlayed.push(id);
        return true;
      },
    },
    haptics: {
      impact: (style = "light") => void buzzed.push(`impact:${style}`),
      notify: (kind) => void buzzed.push(`notify:${kind}`),
      selection: () => void buzzed.push("selection"),
    },
    lifecycle: {
      onPause: (l) => {
        pauseListeners.add(l);
        return () => void pauseListeners.delete(l);
      },
      onResume: (l) => {
        resumeListeners.add(l);
        return () => void resumeListeners.delete(l);
      },
      onBack: () => () => undefined,
    },
    rng: createRng(1),
    games: options.games ?? [],
    sandbox: options.sandbox ?? [],
    ...(options.systemReducedMotion ? { systemReducedMotion: options.systemReducedMotion } : {}),
    frames: { clock: clock as Clock, schedule },
  });
  const host = document.createElement("div");
  document.body.append(host);
  render(<App services={services} />, host);
  await settle();
  return {
    services,
    host,
    adapter,
    clock,
    audioPlayed,
    buzzed,
    frames(count) {
      for (let i = 0; i < count; i += 1) {
        clock.advance(1000 / 60 + 0.01);
        const run = pending;
        pending = null;
        run?.();
      }
    },
    pause: () => {
      for (const listener of [...pauseListeners]) listener();
    },
    resume: () => {
      for (const listener of [...resumeListeners]) listener();
    },
    back: () => services.router.handleBack(),
  };
};

export const game = (
  id: number,
  archetype: GameEntry["archetype"],
  patch: Partial<GameEntry> = {},
): GameEntry => ({
  id,
  slug: `g${id}`,
  name: `Game ${id}`,
  archetype,
  minTouchPoints: 1,
  hasBot: true,
  batch: 1,
  blurb: `Blurb ${id}`,
  rules: `Rules of game ${id}.`,
  load: () => Promise.reject(new Error("not loadable in this test")),
  ...patch,
});
