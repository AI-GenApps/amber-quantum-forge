import {
  createSaveStore,
  createSettingsStore,
  type SettingsStore,
  type StorageAdapter,
  systemPrefersReducedMotion,
} from "@web-games/kit";
import { createSignal, type Signal } from "./signal";

/** What the settings screen edits. The first four live in the kit store, `colorBlind` is ours. */
export interface ViewSettings {
  readonly sound: boolean;
  readonly haptics: boolean;
  readonly reducedMotion: boolean;
  readonly highContrast: boolean;
  readonly colorBlind: boolean;
}

export const defaultViewSettings: ViewSettings = {
  sound: true,
  haptics: true,
  reducedMotion: false,
  highContrast: false,
  colorBlind: false,
};

export interface SettingsApi {
  readonly signal: Signal<ViewSettings>;
  get(): ViewSettings;
  load(): Promise<ViewSettings>;
  set(patch: Partial<ViewSettings>): Promise<ViewSettings>;
  /** True when the player or the system asks for reduced motion. */
  effectiveReducedMotion(): boolean;
}

interface Prefs {
  readonly colorBlind: boolean;
}

export const createSettings = (
  adapter: StorageAdapter,
  gameId: string,
  systemReduced: () => boolean = () => systemPrefersReducedMotion(),
): SettingsApi => {
  const kit: SettingsStore = createSettingsStore(adapter, gameId);
  const prefs = createSaveStore<Prefs>(adapter, {
    key: `${gameId}.prefs`,
    version: 1,
    defaults: () => ({ colorBlind: false }),
    parse: (data) =>
      typeof data === "object" && data !== null
        ? { colorBlind: (data as { colorBlind?: unknown }).colorBlind === true }
        : null,
  });
  const signal = createSignal<ViewSettings>(defaultViewSettings);

  const view = (colorBlind: boolean): ViewSettings => {
    const { sound, haptics, reducedMotion, highContrast } = kit.get();
    return { sound, haptics, reducedMotion, highContrast, colorBlind };
  };

  return {
    signal,
    get: () => signal.get(),
    async load() {
      await kit.load();
      const { data } = await prefs.load();
      signal.set(view(data.colorBlind));
      return signal.get();
    },
    async set(patch) {
      const { colorBlind = signal.get().colorBlind, ...rest } = patch;
      await kit.set(rest);
      await prefs.save({ colorBlind });
      signal.set(view(colorBlind));
      return signal.get();
    },
    effectiveReducedMotion: () => signal.get().reducedMotion || systemReduced(),
  };
};
