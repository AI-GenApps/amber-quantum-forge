import { createSaveStore, type SaveStore, type StorageAdapter } from "@web-games/kit";
import { createSignal, type Signal } from "./signal";
import { APP_SAVE_VERSION, type AppSave, emptyAppSave, parseAppSave } from "./types";

/** The app save in memory, written through to storage after every change. */
export interface AppStore {
  readonly signal: Signal<AppSave>;
  /** Reads the stored save; call once at boot. */
  start(): Promise<void>;
  get(): AppSave;
  update(change: (current: AppSave) => AppSave): void;
  /** Resolves when every write so far has reached storage. */
  flush(): Promise<void>;
}

export const createAppStore = (adapter: StorageAdapter, gameId: string): AppStore => {
  const disk: SaveStore<AppSave> = createSaveStore(adapter, {
    key: `${gameId}.app`,
    version: APP_SAVE_VERSION,
    defaults: emptyAppSave,
    parse: parseAppSave,
  });
  const signal = createSignal<AppSave>(emptyAppSave());
  let pending: Promise<unknown> = Promise.resolve();

  return {
    signal,
    async start() {
      const { data } = await disk.load();
      signal.set(data);
    },
    get: () => signal.get(),
    update(change) {
      const next = change(signal.get());
      signal.set(next);
      pending = pending.then(() => disk.save(next)).catch(() => undefined);
    },
    flush: () => pending.then(() => undefined),
  };
};
