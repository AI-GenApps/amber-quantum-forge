import { emptySave, SAVE_VERSION, type Save, validateSave } from "@web-games/drop-fuse-core";
import { createSaveStore, type SaveStore, type StorageAdapter } from "@web-games/kit";
import { type AppData, defaultApp, defaultProfile, type Profile, parseApp } from "./profile";
import { createSignal, type Signal } from "./signal";

export const SAVE_KEY = "drop-fuse.save";
export const APP_KEY = "drop-fuse.app";

/** The core save keeps its own `version`, so the envelope step only hands the data through. */
const saveStore = (adapter: StorageAdapter): SaveStore<Save> =>
  createSaveStore(adapter, {
    key: SAVE_KEY,
    version: SAVE_VERSION,
    defaults: emptySave,
    migrations: { 1: (data) => data },
    parse: (data) => {
      const result = validateSave(data);
      return result.ok ? result.value : null;
    },
  });

const appStore = (adapter: StorageAdapter): SaveStore<AppData> =>
  createSaveStore(adapter, {
    key: APP_KEY,
    version: 1,
    defaults: defaultApp,
    parse: parseApp,
  });

export interface ProfileService {
  readonly signal: Signal<Profile>;
  get(): Profile;
  load(): Promise<Profile>;
  /** Applies `change` now and writes the result in the background. */
  update(change: (current: Profile) => Profile): Profile;
  /** Resolves when every pending write reached storage. */
  flush(): Promise<void>;
  reset(): Promise<Profile>;
}

export const createProfileService = (adapter: StorageAdapter): ProfileService => {
  const saves = saveStore(adapter);
  const apps = appStore(adapter);
  const signal = createSignal<Profile>(defaultProfile());
  let pending: Promise<unknown> = Promise.resolve();

  const write = (next: Profile): void => {
    pending = pending
      .then(() => Promise.all([saves.save(next.save), apps.save(next.app)]))
      .catch(() => undefined);
  };

  return {
    signal,
    get: () => signal.get(),
    async load() {
      const [save, app] = await Promise.all([saves.load(), apps.load()]);
      const profile: Profile = { save: save.data, app: app.data };
      signal.set(profile);
      return profile;
    },
    update(change) {
      const next = change(signal.get());
      if (next === signal.get()) return next;
      signal.set(next);
      write(next);
      return next;
    },
    async flush() {
      await pending;
    },
    async reset() {
      const fresh = defaultProfile();
      signal.set(fresh);
      await pending;
      await Promise.all([saves.reset(), apps.reset()]);
      return fresh;
    },
  };
};
