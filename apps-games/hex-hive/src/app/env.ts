import { App as CapacitorApp } from "@capacitor/app";
import { toSeed, utcDateOf } from "@web-games/arcade-contract";
import {
  createAudioManager,
  createDefaultAdapter,
  createHaptics,
  createLifecycle,
  createMotion,
  createRouter,
  type Haptics,
  type Lifecycle,
  type StorageAdapter,
  shareContent,
} from "@web-games/kit";
import { createAnnouncer } from "../a11y/announcer";
import { installSounds } from "../audio/synth";
import { createFeedback } from "../feedback/feedback";
import { createSession } from "../game/session";
import { createGameOnline, type GameOnlineOptions } from "../online";
import { wireOnline } from "../online/wire";
import { createProfile } from "../save/profile";
import { createStores } from "../save/stores";
import { createSettings } from "../settings/settings";
import { createSignal } from "../state/signal";
import type { AppEnv } from "./AppContext";
import type { Routes } from "./routes";

export interface EnvOptions {
  readonly adapter?: StorageAdapter;
  readonly now?: () => number;
  readonly newSeed?: () => number;
  readonly share?: typeof shareContent;
  readonly lifecycle?: Lifecycle;
  readonly haptics?: Haptics;
  readonly audio?: AppEnv["audio"];
  readonly systemReducedMotion?: () => boolean;
  readonly files?: ReadonlyMap<string, string>;
  /** Online wiring; the defaults read the Vite build environment and use the browser's `fetch`. */
  readonly online?: Pick<GameOnlineOptions, "env" | "fetch" | "identity" | "linker">;
}

const randomSeed = (): number => {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi?.getRandomValues)
    return toSeed(cryptoApi.getRandomValues(new Uint32Array(1))[0] ?? 0);
  return toSeed(Math.floor(Math.random() * 2 ** 32));
};

/** Builds the app's services. `main.tsx` uses the defaults; tests inject fakes. */
export const createEnv = (options: EnvOptions = {}): AppEnv => {
  const adapter = options.adapter ?? createDefaultAdapter();
  const now = options.now ?? Date.now;
  const today = (): string => utcDateOf(now());
  const stores = createStores(adapter);
  const profile = createProfile(stores);
  const settings = createSettings(adapter, undefined, options.systemReducedMotion);
  const audio = options.audio ?? createAudioManager({ volumes: { master: 0.9 } });
  const haptics = options.haptics ?? createHaptics();
  const feedback = createFeedback({ audio, haptics });
  const announcer = createAnnouncer();
  const session = createSession({
    profile,
    today,
    newSeed: options.newSeed ?? randomSeed,
    feedback,
    announce: announcer.say,
  });
  const online = createGameOnline({
    ...options.online,
    adapter,
    profile,
    now,
    onWipe: session.leave,
  });
  wireOnline(online, profile);
  const lifecycle = options.lifecycle ?? createLifecycle();
  lifecycle.onResume(() => void online.resume());
  return {
    adapter,
    profile,
    settings,
    session,
    router: createRouter<Routes>("boot"),
    motion: createMotion(() => settings.reducedMotion()),
    audio,
    haptics,
    feedback,
    lifecycle,
    online,
    announcer,
    toast: createSignal<{ id: number; message: string } | null>(null),
    share: options.share ?? shareContent,
    now,
    today,
    files: options.files,
    exitApp: () => void CapacitorApp.exitApp().catch(() => undefined),
    async boot() {
      await settings.load();
      await profile.load(today());
      installSounds(audio);
      // Not awaited: the cloud never delays the first screen, and it needs the local save loaded.
      void online.start().catch(() => undefined);
      return profile.get().meta.onboarded ? "home" : "onboarding";
    },
  };
};
