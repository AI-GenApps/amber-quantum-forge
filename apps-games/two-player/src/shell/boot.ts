import {
  type AudioManager,
  createRouter,
  type Haptics,
  type Lifecycle,
  type Rng,
  type StorageAdapter,
} from "@web-games/kit";
import type { GameEntry } from "../catalog";
import { createFeel } from "../feel";
import type { Routes } from "./routes";
import { type AppServices, createStores, effectiveReducedMotion } from "./services";

export interface BootOptions {
  adapter: StorageAdapter;
  audio: Pick<AudioManager, "play">;
  haptics: Pick<Haptics, "impact" | "notify" | "selection">;
  lifecycle: Pick<Lifecycle, "onPause" | "onResume" | "onBack">;
  /** Seeds the feel effects (particles); not the games. */
  rng: Rng;
  games: readonly GameEntry[];
  sandbox?: readonly GameEntry[];
  systemReducedMotion?: () => boolean;
  frames?: AppServices["frames"];
}

/**
 * Builds the app services and loads what was saved: settings and the tournament scoreboard.
 * Resolves once both are read, so the first screen already shows the saved values.
 */
export const bootServices = async (options: BootOptions): Promise<AppServices> => {
  const stores = createStores(options.adapter);
  await Promise.all([stores.settings.load(), stores.scoreboard.load()]);
  const systemReducedMotion = options.systemReducedMotion ?? (() => false);
  const services: AppServices = {
    router: createRouter<Routes>("home"),
    settings: stores.settings,
    scoreboard: stores.scoreboard,
    lifecycle: options.lifecycle,
    games: options.games,
    sandbox: options.sandbox ?? [],
    systemReducedMotion,
    ...(options.frames ? { frames: options.frames } : {}),
    feel: createFeel({
      audio: options.audio,
      haptics: options.haptics,
      rng: options.rng,
      settings: () => {
        const settings = stores.settings.get();
        return {
          sound: settings.sound,
          haptics: settings.haptics,
          reducedMotion: effectiveReducedMotion(services, settings),
        };
      },
    }),
  };
  return services;
};
