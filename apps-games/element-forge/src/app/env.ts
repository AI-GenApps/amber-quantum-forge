import { App as CapacitorApp } from "@capacitor/app";
import type { AccountLinker, FetchLike, GuestIdentity } from "@web-games/arcade-online";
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
import { createGameOnline, type OnlineEnv } from "../online/create";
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
  /** The `VITE_*` values; defaults to `import.meta.env`. Tests pass `{}` (no online) or a full config. */
  readonly onlineEnv?: OnlineEnv;
  readonly fetch?: FetchLike;
  readonly nowMs?: () => number;
  /** Tests only: a fake Firebase identity and account linker. */
  readonly identity?: GuestIdentity;
  readonly linker?: AccountLinker;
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
  const online = createGameOnline({
    env: options.onlineEnv ?? import.meta.env,
    adapter,
    store,
    ...(options.fetch ? { fetch: options.fetch } : {}),
    ...(options.nowMs ? { now: options.nowMs } : {}),
    ...(options.identity ? { identity: options.identity } : {}),
    ...(options.linker ? { linker: options.linker } : {}),
  });
  return {
    store,
    settings,
    router: createRouter<Routes>("home"),
    feedback,
    haptics,
    announcer: createAnnouncer(),
    ...(options.lifecycle ? { lifecycle: options.lifecycle } : {}),
    ...(online.configured ? { online } : {}),
    now: options.now ?? (() => new Date()),
    randomSeed: options.randomSeed ?? defaultSeed,
    share: options.share ?? shareContent,
    boot: async () => {
      await Promise.all([store.start(), settings.load()]);
      feedback.syncSettings(settings.get());
      // Never awaited: play does not wait for the network, and a failure here is not an error.
      if (online.configured) online.start().catch(() => undefined);
    },
    exitApp: options.exitApp ?? (() => void CapacitorApp.exitApp()),
  };
};

export const createRealEnv = (): AppEnv => createEnv({ lifecycle: createLifecycle() });
