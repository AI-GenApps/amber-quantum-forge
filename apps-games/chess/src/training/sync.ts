import type { ApiError } from "../online/net/http";
import {
  type TrainingApi,
  TrainingApiError,
  type TrainingResult,
} from "../online/net/training-api";
import type { ChessStore } from "../save/store";
import { createSignal, type Signal } from "../state/signal";

/** `idle`: nothing is waiting or all went through; the others describe the last attempt. */
type SyncPhase = "idle" | "uploading" | "offline" | "error";

export interface SyncState {
  readonly phase: SyncPhase;
  /** What the server stored, by normalised YYYYMMDD; kept for this session only. */
  readonly results: Readonly<Record<string, TrainingResult>>;
}

export interface TrainingSync {
  readonly state: Signal<SyncState>;
  /** Sends the queued Daily attempts, oldest first. Never throws and never runs twice at once. */
  flush(): Promise<void>;
}

export interface TrainingSyncDeps {
  readonly store: ChessStore;
  readonly api: TrainingApi;
  /** False when the build has no backend: nothing can be sent, the queue just waits. */
  readonly configured: boolean;
  /** A hint that the device has no network; a failed request tells the truth anyway. */
  readonly isOffline?: () => boolean;
}

/** `20261210` to `2026-12-10`, or null for a key the queue should never hold. */
export const isoDate = (key: string): string | null =>
  /^\d{8}$/.test(key) ? `${key.slice(0, 4)}-${key.slice(4, 6)}-${key.slice(6, 8)}` : null;

/**
 * A 4xx that retrying cannot fix (bad placement, a date out of range, another generator version,
 * a repeat). 401 and 429 pass with time or a new session, 404 means an older backend, and 408 is
 * a timeout, so those stay queued.
 */
const isPermanent = (error: ApiError): boolean =>
  error.status >= 400 && error.status < 500 && ![401, 404, 408, 429].includes(error.status);

const dropFromQueue = (store: ChessStore, date: string): void => {
  store.update((save) => {
    const { daily } = save.training;
    if (!daily.pendingSubmissions.some((entry) => entry.date === date)) return save;
    return {
      ...save,
      training: {
        ...save.training,
        daily: {
          ...daily,
          pendingSubmissions: daily.pendingSubmissions.filter((entry) => entry.date !== date),
        },
      },
    };
  });
};

export const createTrainingSync = (deps: TrainingSyncDeps): TrainingSync => {
  const { store, api } = deps;
  const state = createSignal<SyncState>({ phase: "idle", results: {} });
  let flight: Promise<void> | null = null;

  const patch = (changes: Partial<SyncState>): void => state.set({ ...state.get(), ...changes });
  const remember = (date: string, result: TrainingResult): void =>
    patch({ results: { ...state.get().results, [date]: result } });

  const run = async (): Promise<void> => {
    const queue = store.get().training.daily.pendingSubmissions;
    if (queue.length === 0) {
      patch({ phase: "idle" });
      return;
    }
    if (!deps.configured || deps.isOffline?.() === true) {
      patch({ phase: "offline" });
      return;
    }
    patch({ phase: "uploading" });
    for (const entry of queue) {
      const date = isoDate(entry.date);
      if (date === null) {
        dropFromQueue(store, entry.date);
        continue;
      }
      try {
        const result = await api.submitDaily({
          date,
          placement: entry.placement,
          durationMs: entry.durationMs,
          generatorVersion: entry.generatorVersion,
        });
        remember(entry.date, result);
        dropFromQueue(store, entry.date);
      } catch (error) {
        const failure = error as ApiError;
        if (failure instanceof TrainingApiError && failure.code === "already_submitted") {
          // The first attempt counts: keep the server's result and stop retrying.
          if (failure.result !== null) remember(entry.date, failure.result);
          dropFromQueue(store, entry.date);
        } else if (typeof failure.status === "number" && isPermanent(failure)) {
          dropFromQueue(store, entry.date);
        } else {
          // Offline or the server is struggling: keep the rest of the queue for the next try.
          patch({ phase: failure.status === 0 ? "offline" : "error" });
          return;
        }
      }
    }
    patch({ phase: "idle" });
  };

  return {
    state,
    flush() {
      flight ??= run()
        .catch(() => patch({ phase: "error" }))
        .finally(() => {
          flight = null;
        });
      return flight;
    },
  };
};
