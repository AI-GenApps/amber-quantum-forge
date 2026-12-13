import {
  createSaveStore,
  type LoadResult,
  type SaveSchema,
  type StorageAdapter,
} from "@web-games/kit";
import { createSignal, type Signal } from "../state/signal";

export const AUTOSAVE_DELAY_MS = 250;

/** A save slot held in memory (as a signal) and written to storage a moment after the last change. */
export interface Slot<T> {
  readonly signal: Signal<T>;
  get(): T;
  load(): Promise<LoadResult<T>>;
  update(change: (current: T) => T): T;
  /** Writes pending changes now (called when the app is paused and in tests). */
  flush(): Promise<void>;
  reset(): Promise<T>;
}

export const createSlot = <T>(
  adapter: StorageAdapter,
  schema: SaveSchema<T>,
  delayMs: number = AUTOSAVE_DELAY_MS,
): Slot<T> => {
  const kit = createSaveStore(adapter, schema);
  const signal = createSignal<T>(schema.defaults());
  let dirty = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let writing: Promise<void> = Promise.resolve();

  const cancel = (): void => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };
  const write = async (): Promise<void> => {
    if (!dirty) return;
    dirty = false;
    try {
      await kit.save(signal.get());
    } catch {
      dirty = true;
    }
  };
  const flush = (): Promise<void> => {
    cancel();
    writing = writing.then(write);
    return writing;
  };

  return {
    signal,
    get: () => signal.get(),
    async load() {
      const result = await kit.load();
      dirty = false;
      signal.set(result.data);
      return result;
    },
    update(change) {
      const next = change(signal.get());
      signal.set(next);
      dirty = true;
      cancel();
      timer = setTimeout(() => {
        timer = null;
        void flush();
      }, delayMs);
      return next;
    },
    flush,
    async reset() {
      cancel();
      dirty = false;
      let fresh: T;
      try {
        fresh = await kit.reset();
      } catch {
        fresh = schema.defaults();
      }
      signal.set(fresh);
      return fresh;
    },
  };
};
