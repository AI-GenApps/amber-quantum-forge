import type { PlaygamaStorageAdapter, PlaygamaStorageApi } from "./types";

export const DEFAULT_PLAYGAMA_STORAGE_KEY = "save_v1";
export const MAX_PLAYGAMA_SAVE_BYTES = 1024 * 1024;

interface PlaygamaStorageOptions {
  readonly storage: PlaygamaStorageApi;
  readonly storageKey?: string;
  readonly onError?: (context: string, error: unknown) => void;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function unwrapValue(raw: unknown): unknown {
  if (Array.isArray(raw)) return raw[0];
  return raw;
}

/**
 * Reads the stored bundle. Absent or blank values are a legitimately empty save. A value that is
 * present but cannot be read as a bundle throws, so the adapter stays unhydrated and never
 * overwrites a save it could not understand.
 */
function parseBundle(raw: unknown): Record<string, string> {
  const unwrapped = unwrapValue(raw);
  if (unwrapped === null || unwrapped === undefined) return {};
  let candidate: unknown = unwrapped;
  if (typeof unwrapped === "string") {
    const trimmed = unwrapped.trim();
    if (!trimmed) return {};
    try {
      candidate = JSON.parse(trimmed);
    } catch {
      throw new Error("Playgama save bundle is not valid JSON");
    }
  }
  if (!isRecord(candidate)) throw new Error("Playgama save bundle is not an object");
  const entries: Record<string, string> = {};
  for (const [key, value] of Object.entries(candidate)) {
    if (typeof value === "string") entries[key] = value;
  }
  return entries;
}

function byteLength(text: string): number {
  return new TextEncoder().encode(text).byteLength;
}

export function createPlaygamaStorageAdapter(
  options: PlaygamaStorageOptions,
): PlaygamaStorageAdapter {
  const storageKey = options.storageKey ?? DEFAULT_PLAYGAMA_STORAGE_KEY;
  const report = options.onError ?? (() => undefined);
  let loaded = false;
  let loadPromise: Promise<void> | null = null;
  let dirty = false;
  let writeChain: Promise<void> = Promise.resolve();
  let cache: Record<string, string> = {};

  /** Loads the stored bundle once. A failed load is retried on the next call, never cached. */
  const ensureLoaded = async (): Promise<void> => {
    if (loaded) return;
    if (!loadPromise) {
      loadPromise = (async () => {
        try {
          const raw = await options.storage.get(storageKey);
          cache = { ...parseBundle(raw), ...cache };
          loaded = true;
        } catch (error) {
          report("playgama.storage.get", error);
          throw error;
        } finally {
          loadPromise = null;
        }
      })();
    }
    await loadPromise;
  };

  const commit = async (): Promise<void> => {
    if (!dirty) return;
    const payload = JSON.stringify(cache);
    // An oversized bundle is not retried: dirty stays false until the next change marks it again.
    dirty = false;
    if (byteLength(payload) > MAX_PLAYGAMA_SAVE_BYTES) {
      const error = new Error("Playgama save exceeds 1 MiB limit");
      report("playgama.storage.limit", error);
      throw error;
    }
    try {
      await options.storage.set(storageKey, payload);
    } catch (error) {
      dirty = true;
      report("playgama.storage.set", error);
    }
  };

  const enqueuePersist = (): Promise<void> => {
    dirty = true;
    const run = writeChain.then(commit, commit);
    writeChain = run.catch(() => undefined);
    return run;
  };

  return {
    name: "playgama",
    async hydrate() {
      try {
        await ensureLoaded();
      } catch {
        // Already reported. Reads and writes retry the load and refuse to persist until it works.
      }
    },
    async get(key) {
      await ensureLoaded();
      return Object.hasOwn(cache, key) ? (cache[key] ?? null) : null;
    },
    async set(key, value) {
      await ensureLoaded();
      cache[key] = value;
      await enqueuePersist();
    },
    async remove(key) {
      await ensureLoaded();
      if (!Object.hasOwn(cache, key)) return;
      delete cache[key];
      await enqueuePersist();
    },
    async flush() {
      try {
        await ensureLoaded();
      } catch {
        return;
      }
      if (dirty) await enqueuePersist();
      else await writeChain;
    },
  };
}
