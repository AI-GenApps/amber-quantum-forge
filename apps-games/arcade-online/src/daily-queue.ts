import {
  DAILY_SUBMIT_WINDOW_DAYS,
  type DailySubmitResponse,
  isUtcDate,
  MAX_ENCODED_LENGTH,
  utcDateOf,
} from "@web-games/arcade-contract";
import type { StorageAdapter } from "@web-games/kit";
import type { ArcadeApi } from "./api";
import { ApiError } from "./http";
import { createSignal, type Signal } from "./signal";

/** A finished daily board waiting for the network. */
export interface DailyQueueEntry {
  readonly date: string;
  /** The core's `encodeMoves` output. */
  readonly moves: string;
  readonly attempts: number;
  readonly nextAttemptAtMs: number;
}

export type DailyOutcome =
  /** The server replayed the moves and ranked them. */
  | { readonly status: "submitted"; readonly response: DailySubmitResponse }
  /** Kept on the device; it is retried with backoff and on the next start or resume. */
  | { readonly status: "queued" }
  /** The server (or the window of dates) refused it for good; it is not retried. */
  | { readonly status: "rejected"; readonly code: string }
  /** Online is not configured: nothing is sent and nothing is queued. */
  | { readonly status: "unavailable" };

export interface DailyState {
  readonly pending: number;
  readonly lastResult: DailySubmitResponse | null;
  readonly lastRejected: { readonly date: string; readonly code: string } | null;
}

export interface DailyService {
  readonly state: Signal<DailyState>;
  /** Sends the result now when it can, else queues it. Never throws. */
  submit(date: string, moves: string): Promise<DailyOutcome>;
  /** Tries every queued result that is due (all of them with `force`). Never throws. */
  flush(force?: boolean): Promise<void>;
  /** Reads the stored queue (call on start so the pending count is right). */
  hydrate(): Promise<void>;
  /** Drops every queued result (after sign out or deletion: they belong to that profile). */
  forget(): Promise<void>;
  /** Stops the retry timer. */
  dispose(): void;
}

export interface DailyDeps {
  readonly configured: boolean;
  readonly api: Pick<ArcadeApi, "submitDaily">;
  readonly storage: StorageAdapter;
  readonly queueKey: string;
  readonly now: () => number;
}

export const BACKOFF_BASE_MS = 30_000;
export const BACKOFF_MAX_MS = 30 * 60_000;
const MAX_QUEUED = 14;
const DAY_MS = 86_400_000;

/** 30 s, 1 min, 2 min ... capped at 30 min, by the number of failed attempts so far. */
export const backoffMs = (attempts: number): number =>
  Math.min(BACKOFF_BASE_MS * 2 ** Math.max(0, attempts - 1), BACKOFF_MAX_MS);

const parseQueue = (raw: string | null): DailyQueueEntry[] => {
  if (raw === null) return [];
  try {
    const list: unknown = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    return list.flatMap((item): DailyQueueEntry[] => {
      const { date, moves, attempts, nextAttemptAtMs } = (item ?? {}) as Partial<DailyQueueEntry>;
      return typeof date === "string" &&
        isUtcDate(date) &&
        typeof moves === "string" &&
        moves !== "" &&
        typeof attempts === "number" &&
        typeof nextAttemptAtMs === "number"
        ? [{ date, moves, attempts, nextAttemptAtMs }]
        : [];
    });
  } catch {
    return [];
  }
};

/** A refusal that will not change on retry; a missing network, 401, 429 and 5xx are worth another try. */
const isPermanent = (error: ApiError): boolean =>
  !error.isTransient && error.status !== 401 && error.status !== 403;

export const createDailyQueue = (deps: DailyDeps): DailyService => {
  const state = createSignal<DailyState>({ pending: 0, lastResult: null, lastRejected: null });
  let queue: DailyQueueEntry[] = [];
  let loaded = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  /** Everything touching the queue runs one after the other. */
  let chain: Promise<unknown> = Promise.resolve();
  const outcomes = new Map<string, DailyOutcome>();

  const exclusive = <T>(work: () => Promise<T>): Promise<T> => {
    const next = chain.then(work, work);
    chain = next.catch(() => undefined);
    return next;
  };

  const load = async (): Promise<void> => {
    if (loaded) return;
    loaded = true;
    queue = parseQueue(await deps.storage.get(deps.queueKey).catch(() => null));
    state.set({ ...state.get(), pending: queue.length });
  };
  const persist = async (): Promise<void> => {
    state.set({ ...state.get(), pending: queue.length });
    const write =
      queue.length === 0
        ? deps.storage.remove(deps.queueKey)
        : deps.storage.set(deps.queueKey, JSON.stringify(queue));
    await write.catch(() => undefined);
  };

  const arm = (): void => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    if (queue.length === 0) return;
    const soonest = Math.min(...queue.map((entry) => entry.nextAttemptAtMs));
    timer = setTimeout(
      () => {
        timer = null;
        void flush(false);
      },
      Math.max(1000, soonest - deps.now()),
    );
  };

  const drop = (entry: DailyQueueEntry, outcome: DailyOutcome): void => {
    queue = queue.filter((other) => other.date !== entry.date);
    outcomes.set(entry.date, outcome);
    if (outcome.status === "rejected") {
      state.set({ ...state.get(), lastRejected: { date: entry.date, code: outcome.code } });
    }
  };

  const attemptAll = async (force: boolean): Promise<void> => {
    await load();
    const oldest = utcDateOf(deps.now() - DAILY_SUBMIT_WINDOW_DAYS * DAY_MS);
    for (const entry of [...queue]) {
      if (entry.date < oldest) {
        drop(entry, { status: "rejected", code: "date_out_of_window" });
        continue;
      }
      if (!force && entry.nextAttemptAtMs > deps.now()) continue;
      try {
        const response = await deps.api.submitDaily({ date: entry.date, moves: entry.moves });
        if (response.accepted) {
          drop(entry, { status: "submitted", response });
          state.set({ ...state.get(), lastResult: response });
        } else {
          drop(entry, { status: "rejected", code: "not_accepted" });
        }
      } catch (error) {
        if (error instanceof ApiError && isPermanent(error)) {
          drop(entry, { status: "rejected", code: error.code });
          continue;
        }
        const attempts = entry.attempts + 1;
        queue = queue.map((other) =>
          other.date === entry.date
            ? { ...other, attempts, nextAttemptAtMs: deps.now() + backoffMs(attempts) }
            : other,
        );
        outcomes.set(entry.date, { status: "queued" });
        // The network (or the session) is down: the rest would fail the same way.
        break;
      }
    }
    await persist();
    arm();
  };

  const flush = (force = false): Promise<void> => {
    if (!deps.configured) return Promise.resolve();
    return exclusive(() => attemptAll(force)).catch(() => undefined);
  };

  return {
    state,
    async submit(date, moves) {
      if (!deps.configured) return { status: "unavailable" };
      if (!isUtcDate(date) || moves === "" || moves.length > MAX_ENCODED_LENGTH) {
        return { status: "rejected", code: "bad_request" };
      }
      try {
        return await exclusive(async () => {
          await load();
          outcomes.delete(date);
          // One result per date: a later one replaces it (the server keeps the better anyway).
          queue = [
            ...queue.filter((entry) => entry.date !== date),
            { date, moves, attempts: 0, nextAttemptAtMs: deps.now() },
          ].slice(-MAX_QUEUED);
          await persist();
          await attemptAll(false);
          return outcomes.get(date) ?? { status: "queued" };
        });
      } catch {
        return { status: "queued" };
      }
    },
    flush,
    hydrate: () => exclusive(load).catch(() => undefined),
    forget() {
      return exclusive(async () => {
        loaded = true;
        queue = [];
        outcomes.clear();
        state.set({ pending: 0, lastResult: null, lastRejected: null });
        if (timer !== null) clearTimeout(timer);
        timer = null;
        await deps.storage.remove(deps.queueKey).catch(() => undefined);
      });
    },
    dispose() {
      if (timer !== null) clearTimeout(timer);
      timer = null;
    },
  };
};
