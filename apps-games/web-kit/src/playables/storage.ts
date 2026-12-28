import type { PlayablesGameApi, PlayablesStorageAdapter } from "./types";

const SAVE_FORMAT = "web-games-playables";
const SAVE_VERSION = 1;
export const MAX_PLAYABLES_SAVE_BYTES = 3 * 1024 * 1024;

interface StoredEnvelope {
  readonly format: typeof SAVE_FORMAT;
  readonly version: typeof SAVE_VERSION;
  readonly gameId: string;
  readonly entries: Record<string, string>;
  readonly backup?: string;
}

interface DecodedSave {
  readonly entries: Map<string, string>;
  readonly backup?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function decode(raw: string, gameId: string): DecodedSave {
  if (raw.length === 0) return { entries: new Map() };
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return { entries: new Map(), backup: raw };
  }
  if (!isRecord(value)) return { entries: new Map(), backup: raw };
  if (
    value.format === SAVE_FORMAT &&
    typeof value.version === "number" &&
    value.version > SAVE_VERSION
  ) {
    throw new Error(
      `Playables save version ${value.version} is newer than supported version ${SAVE_VERSION}`,
    );
  }
  if (
    value.format !== SAVE_FORMAT ||
    value.version !== SAVE_VERSION ||
    value.gameId !== gameId ||
    !isRecord(value.entries)
  ) {
    return { entries: new Map(), backup: raw };
  }
  const entries = new Map<string, string>();
  for (const [key, entry] of Object.entries(value.entries)) {
    if (typeof entry !== "string") return { entries: new Map(), backup: raw };
    entries.set(key, entry);
  }
  if (value.backup !== undefined && typeof value.backup !== "string") {
    return { entries: new Map(), backup: raw };
  }
  return value.backup === undefined ? { entries } : { entries, backup: value.backup };
}

function encode(
  gameId: string,
  entries: ReadonlyMap<string, string>,
  backup: string | undefined,
): string {
  const values = Object.fromEntries(entries);
  const envelope: StoredEnvelope =
    backup === undefined
      ? { format: SAVE_FORMAT, version: SAVE_VERSION, gameId, entries: values }
      : { format: SAVE_FORMAT, version: SAVE_VERSION, gameId, entries: values, backup };
  const raw = JSON.stringify(envelope);
  if (new TextEncoder().encode(raw).byteLength >= MAX_PLAYABLES_SAVE_BYTES) {
    throw new Error(`Playables save exceeds ${MAX_PLAYABLES_SAVE_BYTES} bytes`);
  }
  return raw;
}

export function createPlayablesStorageAdapter(
  gameId: string,
  game: Pick<PlayablesGameApi, "loadData" | "saveData">,
): PlayablesStorageAdapter {
  if (gameId.trim().length === 0) throw new Error("Playables gameId must not be empty");
  let entries = new Map<string, string>();
  let backup: string | undefined;
  let queue: Promise<unknown> = Promise.resolve();
  const ready = game.loadData().then((raw) => {
    const decoded = decode(raw, gameId);
    entries = decoded.entries;
    backup = decoded.backup;
  });
  const enqueue = <T>(task: () => Promise<T>): Promise<T> => {
    const result = queue.then(task, task);
    queue = result.catch(() => undefined);
    return result;
  };
  const persist = async (next: Map<string, string>): Promise<void> => {
    const data = encode(gameId, next, backup);
    await game.saveData(data);
    entries = next;
  };
  return {
    name: "youtube-playables",
    ready: () => ready,
    flush: async () => {
      await ready;
      await queue;
    },
    get: async (key) => {
      await ready;
      return enqueue(async () => entries.get(key) ?? null);
    },
    set: async (key, value) => {
      await ready;
      await enqueue(async () => {
        const next = new Map(entries);
        next.set(key, value);
        await persist(next);
      });
    },
    remove: async (key) => {
      await ready;
      await enqueue(async () => {
        if (!entries.has(key)) return;
        const next = new Map(entries);
        next.delete(key);
        await persist(next);
      });
    },
  };
}
