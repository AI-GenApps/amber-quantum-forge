import { App as CapacitorApp } from "@capacitor/app";
import {
  createDefaultAdapter,
  createHaptics,
  createLifecycle,
  createRouter,
  type Haptics,
  type Lifecycle,
  type StorageAdapter,
  shareContent,
} from "@web-games/kit";
import { createAnnouncer } from "../a11y/announcer";
import { createFeedback } from "../feedback/feedback";
import { createSfx } from "../feedback/sfx";
import { createSettings } from "../state/settings";
import { createAppStore } from "../state/store";
import type { AppEnv } from "./AppContext";
import type { Routes } from "./routes";

export const STORAGE_ID = "element-forge";

export interface EnvOptions {
  readonly adapter?: StorageAdapter;
  readonly now?: () => Date;
  readonly randomSeed?: () => number;
  readonly share?: typeof shareContent;
  readonly haptics?: Haptics;
  readonly lifecycle?: Lifecycle;
  readonly systemReducedMotion?: () => boolean;
  readonly sfxEnabled?: boolean;
  readonly exitApp?: () => void;
}

const defaultSeed = (): number => Math.floor(Math.random() * 0x1_0000_0000);

/** Builds the real app environment; every part can be replaced, which is how tests run it. */
export const createEnv = (options: EnvOptions = {}): AppEnv => {
  const adapter = options.adapter ?? createDefaultAdapter();
  const store = createAppStore(adapter, STORAGE_ID);
  const settings = createSettings(adapter, STORAGE_ID, options.systemReducedMotion);
  const haptics = options.haptics ?? createHaptics();
  const sfx = createSfx(undefined, options.sfxEnabled ?? true);
  const feedback = createFeedback({ sfx, haptics });
  return {
    store,
    settings,
    router: createRouter<Routes>("home"),
    feedback,
    haptics,
    announcer: createAnnouncer(),
    ...(options.lifecycle ? { lifecycle: options.lifecycle } : {}),
    now: options.now ?? (() => new Date()),
    randomSeed: options.randomSeed ?? defaultSeed,
    share: options.share ?? shareContent,
    boot: async () => {
      await Promise.all([store.start(), settings.load()]);
      feedback.syncSettings(settings.get());
    },
    exitApp: options.exitApp ?? (() => void CapacitorApp.exitApp()),
  };
};

export const createRealEnv = (): AppEnv => createEnv({ lifecycle: createLifecycle() });
