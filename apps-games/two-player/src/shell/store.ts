import { createSaveStore, type SaveSchema, type StorageAdapter } from "@web-games/kit";
import { useEffect, useState } from "preact/hooks";

/** A small observable value kept in storage through the kit save store (versioned, repairing). */
export interface Store<T> {
  get(): Readonly<T>;
  /** Reads storage once; listeners hear about it if the stored value differs from the defaults. */
  load(): Promise<Readonly<T>>;
  /** Merges a change, tells listeners at once and then writes to storage. */
  update(change: (current: Readonly<T>) => T): Promise<Readonly<T>>;
  reset(): Promise<Readonly<T>>;
  subscribe(listener: (value: Readonly<T>) => void): () => void;
}

export const createStore = <T>(adapter: StorageAdapter, schema: SaveSchema<T>): Store<T> => {
  const saved = createSaveStore(adapter, schema);
  let current: T = schema.defaults();
  const listeners = new Set<(value: Readonly<T>) => void>();
  const publish = (next: T): void => {
    current = next;
    for (const listener of [...listeners]) listener(current);
  };
  return {
    get: () => current,
    async load() {
      const { data } = await saved.load();
      publish(data);
      return current;
    },
    async update(change) {
      const next = change(current);
      publish(next);
      await saved.save(next);
      return current;
    },
    async reset() {
      publish(schema.defaults());
      await saved.reset();
      return current;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
};

/** Re-renders the component whenever the store changes. */
export const useStore = <T>(store: Store<T>): Readonly<T> => {
  const [value, setValue] = useState<Readonly<T>>(store.get());
  useEffect(() => {
    setValue(store.get());
    return store.subscribe(setValue);
  }, [store]);
  return value;
};
