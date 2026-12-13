import {
  createSaveStore,
  defaultSettings as kitDefaults,
  type SaveSchema,
  type SaveStore,
  type Settings,
  type StorageAdapter,
  sanitizeSettings,
  systemPrefersReducedMotion,
} from "@web-games/kit";
import { createSignal, type Signal } from "../state/signal";

/** The kit's switches plus the two this game adds. */
export interface AppSettings extends Settings {
  /** Palette that never relies on hue alone (a luminance ramp). */
  colorBlind: boolean;
  /** Six on-screen direction buttons under the board. */
  directionPad: boolean;
}

export const SETTINGS_KEY = "hex-hive.settings";

export const defaultAppSettings = (): AppSettings => ({
  ...kitDefaults,
  colorBlind: false,
  directionPad: false,
});

export const parseAppSettings = (data: unknown): AppSettings | null => {
  const kit = sanitizeSettings(data);
  if (kit === null) return null;
  const input = data as Record<string, unknown>;
  const fallback = defaultAppSettings();
  return {
    ...kit,
    colorBlind: typeof input.colorBlind === "boolean" ? input.colorBlind : fallback.colorBlind,
    directionPad:
      typeof input.directionPad === "boolean" ? input.directionPad : fallback.directionPad,
  };
};

export const settingsSchema: SaveSchema<AppSettings> = {
  key: SETTINGS_KEY,
  version: 1,
  defaults: defaultAppSettings,
  parse: parseAppSettings,
};

export interface SettingsController {
  readonly signal: Signal<AppSettings>;
  get(): AppSettings;
  load(): Promise<AppSettings>;
  set(patch: Partial<AppSettings>): Promise<AppSettings>;
  toggle(key: keyof AppSettings): Promise<AppSettings>;
  /** The reduced-motion switch combined with the system preference. */
  reducedMotion(): boolean;
  /** High contrast or colour-blind palette: both use the luminance ramp. */
  safePalette(): boolean;
}

export const createSettings = (
  adapter: StorageAdapter,
  store: SaveStore<AppSettings> = createSaveStore(adapter, settingsSchema),
  systemReduced: () => boolean = () => systemPrefersReducedMotion(),
): SettingsController => {
  const signal = createSignal<AppSettings>(defaultAppSettings());
  const set = async (patch: Partial<AppSettings>): Promise<AppSettings> => {
    const next = parseAppSettings({ ...signal.get(), ...patch }) ?? defaultAppSettings();
    signal.set(next);
    await store.save(next);
    return next;
  };
  return {
    signal,
    get: signal.get,
    async load() {
      const { data } = await store.load();
      signal.set(data);
      return data;
    },
    set,
    toggle: (key) => set({ [key]: !signal.get()[key] }),
    reducedMotion: () => signal.get().reducedMotion || systemReduced(),
    safePalette: () => signal.get().highContrast || signal.get().colorBlind,
  };
};
