import { createSaveStore, type LoadResult, type StorageAdapter } from "@web-games/kit";
import { defaultSave } from "./defaults";
import { withLegacySave } from "./migrations";
import { saveSchema } from "./schema";
import type { ChessSave } from "./types";

export const AUTOSAVE_DELAY_MS = 400;

export type SaveListener = (save: ChessSave) => void;

export interface ChessStore {
  get(): ChessSave;
  load(): Promise<LoadResult<ChessSave>>;
  update(change: (current: ChessSave) => ChessSave): ChessSave;
  flush(): Promise<void>;
  reset(): Promise<ChessSave>;
  subscribe(listener: SaveListener): () => void;
  lastError(): unknown;
  readBackup(): Promise<string | null>;
}

export interface ChessStoreOptions {
  readonly delayMs?: number;
}

export const createChessStore = (
  adapter: StorageAdapter,
  options: ChessStoreOptions = {},
): ChessStore => {
  const delayMs = options.delayMs ?? AUTOSAVE_DELAY_MS;
  const kit = createSaveStore(withLegacySave(adapter), saveSchema);
  const listeners = new Set<SaveListener>();
  let current = defaultSave();
  let dirty = false;
  let failure: unknown = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let writing: Promise<void> = Promise.resolve();

  const notify = (): void => {
    const snapshot = current;
    for (const listener of [...listeners]) listener(snapshot);
  };

  const cancelTimer = (): void => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };

  const write = async (): Promise<void> => {
    if (!dirty) return;
    dirty = false;
    try {
      await kit.save(current);
      failure = null;
    } catch (error) {
      failure = error;
      dirty = true;
    }
  };

  const flush = (): Promise<void> => {
    cancelTimer();
    writing = writing.then(write);
    return writing;
  };

  const schedule = (): void => {
    cancelTimer();
    timer = setTimeout(() => {
      timer = null;
      void flush();
    }, delayMs);
  };

  return {
    get: () => current,
    async load() {
      const result = await kit.load();
      current = result.data;
      dirty = false;
      notify();
      return result;
    },
    update(change) {
      current = change(current);
      dirty = true;
      notify();
      schedule();
      return current;
    },
    flush,
    async reset() {
      cancelTimer();
      dirty = false;
      try {
        current = await kit.reset();
        failure = null;
      } catch (error) {
        current = defaultSave();
        failure = error;
      }
      notify();
      return current;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    lastError: () => failure,
    readBackup: () => kit.readBackup(),
  };
};
