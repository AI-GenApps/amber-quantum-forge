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

function parseBundle(raw: unknown): Record<string, string> {
  const unwrapped = unwrapValue(raw);
  let candidate: unknown = unwrapped;
  if (typeof unwrapped === "string") {
    const trimmed = unwrapped.trim();
    if (!trimmed) return {};
    try {
      candidate = JSON.parse(trimmed);
    } catch {
      return {};
    }
  }
  if (!isRecord(candidate)) return {};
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

  const ensureLoaded = async (): Promise<void> => {
    if (loaded) return;
    if (!loadPromise) {
      loadPromise = (async () => {
        try {
          const raw = await options.storage.get(storageKey);
          cache = { ...parseBundle(raw), ...cache };
        } catch (error) {
          report("playgama.storage.get", error);
        } finally {
          loaded = true;
        }
      })();
    }
    await loadPromise;
  };

  const commit = async (): Promise<void> => {
    if (!dirty) return;
    const payload = JSON.stringify(cache);
    if (byteLength(payload) > MAX_PLAYGAMA_SAVE_BYTES) {
      report("playgama.storage.limit", new Error("Playgama save exceeds 1 MiB limit"));
      return;
    }
    dirty = false;
    try {
      await options.storage.set(storageKey, payload);
    } catch (error) {
      dirty = true;
      report("playgama.storage.set", error);
    }
  };

  const enqueuePersist = (): Promise<void> => {
    dirty = true;
    writeChain = writeChain.then(commit, commit);
    return writeChain;
  };

  return {
    name: "playgama",
    async hydrate() {
      await ensureLoaded();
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
      await ensureLoaded();
      if (dirty) await enqueuePersist();
      else await writeChain;
    },
  };
}
