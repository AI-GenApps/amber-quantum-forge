import {
  createSaveStore,
  type SaveSchema,
  type SaveStore,
  type StorageAdapter,
} from "@web-games/kit";
import { useEffect, useState } from "preact/hooks";

/**
 * Preferences that belong to this device, not to the player's account. They live under their own
 * storage key, outside the synced `solitaire.profile` save, so a cloud sync (which rebuilds the
 * save from the server's copy) can never overwrite them.
 */
export interface DevicePrefs {
  /** Master mute: silences effects and music without touching the two Settings switches. */
  readonly muted: boolean;
}

export const DEVICE_KEY = "solitaire.device";

const defaultDevicePrefs = (): DevicePrefs => ({ muted: false });

const deviceSchema: SaveSchema<DevicePrefs> = {
  key: DEVICE_KEY,
  version: 1,
  defaults: defaultDevicePrefs,
  parse(data) {
    if (typeof data !== "object" || data === null || Array.isArray(data)) return null;
    const muted = (data as Record<string, unknown>).muted;
    return { muted: typeof muted === "boolean" ? muted : false };
  },
};

export interface DeviceStore {
  get(): DevicePrefs;
  /** Applies the change at once and persists it in the background. */
  update(change: Partial<DevicePrefs>): DevicePrefs;
  load(): Promise<void>;
  /** Resolves once every queued write has reached storage. */
  flush(): Promise<void>;
  subscribe(listener: (prefs: DevicePrefs) => void): () => void;
}

export const createDeviceStore = (
  adapter: StorageAdapter,
  store: SaveStore<DevicePrefs> = createSaveStore(adapter, deviceSchema),
): DeviceStore => {
  let current = defaultDevicePrefs();
  let pending: Promise<unknown> = Promise.resolve();
  const listeners = new Set<(prefs: DevicePrefs) => void>();
  const emit = (): void => {
    for (const listener of [...listeners]) listener(current);
  };
  return {
    get: () => current,
    update(change) {
      current = { ...current, ...change };
      pending = store.save(current).catch(() => undefined);
      emit();
      return current;
    },
    async load() {
      current = (await store.load()).data;
      emit();
    },
    async flush() {
      await pending;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
};

export const useDevicePrefs = (store: DeviceStore): DevicePrefs => {
  const [prefs, setPrefs] = useState(store.get());
  useEffect(() => {
    setPrefs(store.get());
    return store.subscribe(setPrefs);
  }, [store]);
  return prefs;
};
