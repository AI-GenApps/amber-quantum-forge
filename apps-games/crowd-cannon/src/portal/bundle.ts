import type { StorageAdapter } from "@web-games/kit";

/** A portal's one save slot, as the SDK stores it. */
export interface BundleBackend {
  /** The stored text, or null when nothing is saved yet. Rejects when the portal cannot be read. */
  load(): Promise<string | null>;
  save(text: string): Promise<void>;
}

/** How the game's keys are packed into that one slot. */
export interface BundleCodec {
  /** Throws when the slot holds something this game must not overwrite (a newer save). */
  decode(text: string): Record<string, string>;
  encode(entries: Readonly<Record<string, string>>): string;
}

export interface BundleStorage extends StorageAdapter {
  /** Loads the slot once; resolves whether or not it worked. */
  hydrate(): Promise<void>;
  /** Resolves when every queued write reached the portal. */
  flush(): Promise<void>;
}

export interface BundleOptions {
  readonly name: string;
  readonly backend: BundleBackend;
  readonly codec: BundleCodec;
  /** The most bytes the portal accepts in the slot. A bigger save is kept in memory and not sent. */
  readonly maxBytes: number;
  /** Used for the whole session when the slot cannot be read, so the saved progress is never overwritten. */
  readonly fallback: StorageAdapter;
  readonly onError?: (context: string, error: unknown) => void;
}

const bytesOf = (text: string): number => new TextEncoder().encode(text).byteLength;

/**
 * A key-value store over a portal's single save slot: every key lives in memory, and each change
 * writes the whole bundle through `backend`, one write at a time. If the slot cannot be read the store
 * hands everything to `fallback`: writing over a save we could not read would destroy it.
 */
export const createBundleStorage = (options: BundleOptions): BundleStorage => {
  const report = options.onError ?? (() => undefined);
  let entries: Record<string, string> = {};
  let usable = true;
  let loading: Promise<void> | null = null;
  let writes: Promise<void> = Promise.resolve();
  let dirty = false;

  const hydrate = (): Promise<void> => {
    loading ??= (async () => {
      try {
        const text = await options.backend.load();
        entries = text === null || text === "" ? {} : { ...options.codec.decode(text) };
      } catch (error) {
        usable = false;
        report(`${options.name}: reading the save`, error);
      }
    })();
    return loading;
  };

  const commit = async (): Promise<void> => {
    if (!dirty) return;
    const text = options.codec.encode(entries);
    if (bytesOf(text) > options.maxBytes) {
      dirty = false;
      report(`${options.name}: save too big`, new Error(`over ${options.maxBytes} bytes`));
      return;
    }
    dirty = false;
    try {
      await options.backend.save(text);
    } catch (error) {
      dirty = true;
      report(`${options.name}: writing the save`, error);
    }
  };

  const persist = (): Promise<void> => {
    dirty = true;
    writes = writes.then(commit, commit);
    return writes;
  };

  return {
    name: options.name,
    hydrate,
    async get(key) {
      await hydrate();
      if (!usable) return options.fallback.get(key);
      return Object.hasOwn(entries, key) ? (entries[key] ?? null) : null;
    },
    async set(key, value) {
      await hydrate();
      if (!usable) return options.fallback.set(key, value);
      entries[key] = value;
      await persist();
    },
    async remove(key) {
      await hydrate();
      if (!usable) return options.fallback.remove(key);
      if (!Object.hasOwn(entries, key)) return;
      delete entries[key];
      await persist();
    },
    async flush() {
      await hydrate();
      if (usable && dirty) await persist();
      else await writes;
    },
  };
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const stringEntries = (value: unknown): Record<string, string> | null => {
  if (!isRecord(value)) return null;
  const out: Record<string, string> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry !== "string") return null;
    out[key] = entry;
  }
  return out;
};

/** The plain bundle Playgama's pilot games use: a JSON object of string values. Unreadable text starts a fresh save. */
export const plainCodec: BundleCodec = {
  decode(text) {
    try {
      return stringEntries(JSON.parse(text)) ?? {};
    } catch {
      return {};
    }
  },
  encode: (entries) => JSON.stringify(entries),
};

const ENVELOPE_FORMAT = "web-games-playables";
const ENVELOPE_VERSION = 1;

/**
 * The envelope the other web games use for YouTube Playables cloud saves (same `format`, `version`
 * and `gameId` fields), so a save written here is read by the shared kit later. A slot that does not
 * parse is kept under `backup` instead of being thrown away; a newer version is refused.
 */
export const envelopeCodec = (gameId: string): BundleCodec => {
  let backup: string | undefined;
  return {
    decode(text) {
      let value: unknown;
      try {
        value = JSON.parse(text);
      } catch {
        backup = text;
        return {};
      }
      if (!isRecord(value)) {
        backup = text;
        return {};
      }
      if (
        value.format === ENVELOPE_FORMAT &&
        typeof value.version === "number" &&
        value.version > ENVELOPE_VERSION
      ) {
        throw new Error(`save version ${value.version} is newer than ${ENVELOPE_VERSION}`);
      }
      const found = stringEntries(value.entries);
      if (
        value.format !== ENVELOPE_FORMAT ||
        value.version !== ENVELOPE_VERSION ||
        value.gameId !== gameId ||
        found === null
      ) {
        backup = text;
        return {};
      }
      if (typeof value.backup === "string") backup = value.backup;
      return found;
    },
    encode: (entries) =>
      JSON.stringify({
        format: ENVELOPE_FORMAT,
        version: ENVELOPE_VERSION,
        gameId,
        entries,
        ...(backup === undefined ? {} : { backup }),
      }),
  };
};
