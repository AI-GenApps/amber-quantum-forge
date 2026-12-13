import {
  createSaveStore,
  defaultSettings as kitDefaults,
  type SaveStore,
  type Settings,
  type StorageAdapter,
  sanitizeSettings,
  systemPrefersReducedMotion,
} from "@web-games/kit";
import { createSignal, type Signal } from "./signal";

/** The kit's switches plus the colour-blind palette this game adds. */
export interface GameSettings extends Settings {
  colorBlind: boolean;
}

export const SETTINGS_KEY = "drop-fuse.settings";

export const defaultGameSettings = (): GameSettings => ({ ...kitDefaults, colorBlind: false });

export const parseGameSettings = (data: unknown): GameSettings | null => {
  const kit = sanitizeSettings(data);
  if (kit === null) return null;
  const colorBlind = (data as { colorBlind?: unknown }).colorBlind === true;
  return { ...kit, colorBlind };
};

export type SettingKey = keyof GameSettings;

export interface SettingsService {
  readonly signal: Signal<GameSettings>;
  get(): GameSettings;
  load(): Promise<GameSettings>;
  set(patch: Partial<GameSettings>): Promise<GameSettings>;
  toggle(key: SettingKey): Promise<GameSettings>;
  reset(): Promise<GameSettings>;
  /** The player's choice or the system preference. */
  effectiveReducedMotion(systemPrefers?: boolean): boolean;
}

export const createSettingsService = (adapter: StorageAdapter): SettingsService => {
  const store: SaveStore<GameSettings> = createSaveStore(adapter, {
    key: SETTINGS_KEY,
    version: 1,
    defaults: defaultGameSettings,
    parse: parseGameSettings,
  });
  const signal = createSignal<GameSettings>(defaultGameSettings());
  const set = async (patch: Partial<GameSettings>): Promise<GameSettings> => {
    const next = parseGameSettings({ ...signal.get(), ...patch }) ?? defaultGameSettings();
    signal.set(next);
    await store.save(next);
    return next;
  };
  return {
    signal,
    get: () => signal.get(),
    async load() {
      const { data } = await store.load();
      signal.set(data);
      return data;
    },
    set,
    toggle: (key) => set({ [key]: !signal.get()[key] }),
    async reset() {
      const fresh = defaultGameSettings();
      signal.set(fresh);
      await store.reset();
      return fresh;
    },
    effectiveReducedMotion: (systemPrefers = systemPrefersReducedMotion()) =>
      signal.get().reducedMotion || systemPrefers,
  };
};
