import {
  createSettingsStore,
  defaultSettings as kitDefaults,
  type SaveStore,
  type Settings,
  type SettingsStore,
  type StorageAdapter,
} from "@web-games/kit";
import { defaultSettings } from "../save/defaults";
import type { ChessStore } from "../save/store";
import type { ChessSave } from "../save/types";
import { patchSettings } from "../state/actions";

const KIT_KEYS = Object.keys(kitDefaults) as Array<keyof Settings>;

export const kitPart = (save: ChessSave): Settings => {
  const out: Settings = { ...kitDefaults };
  for (const key of KIT_KEYS) out[key] = save.settings[key];
  return out;
};

export const settingsView = (store: ChessStore): SaveStore<Settings> => ({
  key: "chess.save.settings",
  version: 1,
  load: async () => ({ status: "loaded", data: kitPart(store.get()) }),
  save: async (value) => {
    store.update((current) => patchSettings(current, value));
  },
  update: async (change) => {
    const next = change(kitPart(store.get()));
    store.update((current) => patchSettings(current, next));
    return next;
  },
  reset: async () => {
    const fresh = defaultSettings();
    const next: Settings = { ...kitDefaults };
    for (const key of KIT_KEYS) next[key] = fresh[key];
    store.update((current) => patchSettings(current, next));
    return next;
  },
  readBackup: async () => null,
});

export const createGameSettings = (adapter: StorageAdapter, store: ChessStore): SettingsStore =>
  createSettingsStore(adapter, "chess", settingsView(store));
