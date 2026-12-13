import {
  type AudioManager,
  createAudioManager,
  createDefaultAdapter,
  createHaptics,
  createRouter,
  type Haptics,
  type ShareResult,
  type StorageAdapter,
  shareContent,
  systemPrefersReducedMotion,
} from "@web-games/kit";
import { createAnnouncer } from "../a11y/announcer";
import { createDefaultOnline, type OnlineServices } from "../online";
import { createFeedback, silentFeedback } from "../services/feedback";
import { effectiveSound, withMuteGate } from "../services/mute";
import { createSoundManager, MUSIC_ID } from "../services/sound";
import { createDeviceStore } from "../state/device";
import { createProfileStore, type ProfileStore } from "../state/profile";
import type { AppEnv } from "./AppContext";
import type { Routes } from "./routes";

export interface EnvOptions {
  readonly adapter?: StorageAdapter;
  readonly now?: () => number;
  readonly random?: () => number;
  readonly audio?: AudioManager;
  readonly haptics?: Haptics;
  readonly share?: (content: { title?: string; text?: string }) => Promise<ShareResult>;
  readonly systemReducedMotion?: () => boolean;
  /** Tests inject mocked online services; the default reads the `VITE_*` config. */
  readonly createOnline?: (context: {
    readonly storage: StorageAdapter;
    readonly profile: ProfileStore;
    readonly now: () => number;
  }) => OnlineServices;
  /** Tests skip real audio and haptics. */
  readonly silent?: boolean;
}

const defaultOnline = (context: {
  readonly storage: StorageAdapter;
  readonly profile: ProfileStore;
  readonly now: () => number;
}): OnlineServices => createDefaultOnline(context.storage, context.profile, context.now);

/** Wires the services, loads the saved profile and starts on the right first screen. */
export const createEnv = async (options: EnvOptions = {}): Promise<AppEnv> => {
  const adapter = options.adapter ?? createDefaultAdapter();
  const profile = createProfileStore(adapter);
  await profile.load();
  const device = createDeviceStore(adapter);
  await device.load();
  const audio = withMuteGate(
    options.audio ??
      (options.silent ? createAudioManager({ createContext: () => null }) : createSoundManager()),
    () => device.get().muted,
  );
  const haptics = options.haptics ?? createHaptics();
  const settings = profile.get().settings;
  const syncAudio = (): void => {
    audio.syncSettings(effectiveSound({ ...profile.get().settings, muted: device.get().muted }));
  };
  syncAudio();
  haptics.syncSettings(settings);
  profile.subscribe((save) => {
    syncAudio();
    haptics.syncSettings(save.settings);
  });
  device.subscribe(syncAudio);
  if (!options.silent) audio.playMusic(MUSIC_ID, { fadeMs: 1500 });
  const now = options.now ?? (() => Date.now());
  const online = (options.createOnline ?? defaultOnline)({ storage: adapter, profile, now });
  const router = createRouter<Routes>(profile.get().onboardingDone ? "home" : "onboarding");
  return {
    profile,
    device,
    router,
    audio,
    haptics,
    feedback: options.silent ? silentFeedback : createFeedback(audio, haptics),
    announcer: createAnnouncer(),
    online,
    now,
    random: options.random ?? (() => Math.random()),
    systemReducedMotion: options.systemReducedMotion ?? (() => systemPrefersReducedMotion()),
    share: options.share ?? ((content) => shareContent(content)),
  };
};
