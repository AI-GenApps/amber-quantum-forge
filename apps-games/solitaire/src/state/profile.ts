import {
  createSaveStore,
  type LoadStatus,
  type SaveStore,
  type StorageAdapter,
} from "@web-games/kit";
import { defaultSave, type SolitaireSave, saveSchema } from "@web-games/solitaire-core";
import { useEffect, useState } from "preact/hooks";

export interface ProfileStore {
  get(): SolitaireSave;
  /** Applies the change at once and persists it in the background. */
  update(change: (current: SolitaireSave) => SolitaireSave): SolitaireSave;
  load(): Promise<LoadStatus>;
  reset(): Promise<void>;
  /** Resolves once every queued write has reached storage. */
  flush(): Promise<void>;
  subscribe(listener: (save: SolitaireSave) => void): () => void;
}

export const createProfileStore = (
  adapter: StorageAdapter,
  store: SaveStore<SolitaireSave> = createSaveStore(adapter, saveSchema),
): ProfileStore => {
  let current: SolitaireSave = defaultSave();
  let pending: Promise<unknown> = Promise.resolve();
  const listeners = new Set<(save: SolitaireSave) => void>();

  const emit = (): void => {
    for (const listener of [...listeners]) listener(current);
  };
  const persist = (value: SolitaireSave): void => {
    pending = store.save(value).catch(() => undefined);
  };

  return {
    get: () => current,
    update(change) {
      current = change(current);
      persist(current);
      emit();
      return current;
    },
    async load() {
      const result = await store.load();
      current = result.data;
      emit();
      return result.status;
    },
    async reset() {
      current = defaultSave();
      persist(current);
      emit();
      await pending;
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

export const useProfile = (store: ProfileStore): SolitaireSave => {
  const [save, setSave] = useState(store.get());
  useEffect(() => {
    setSave(store.get());
    return store.subscribe(setSave);
  }, [store]);
  return save;
};
