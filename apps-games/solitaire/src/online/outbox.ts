import type { StorageAdapter } from "@web-games/kit";
import {
  addDays,
  dateFromUtcMs,
  dayNumber,
  formatDate,
  parseDate,
  VARIANT_IDS,
  type VariantId,
} from "@web-games/solitaire-core";
import type { SolitaireApi } from "./net/api";
import { ApiError } from "./net/http";
import { createSignal, type Signal } from "./signal";
import type { WireSubmitted } from "./wire";

export const OUTBOX_KEY = "solitaire.online.outbox";

/** A won daily deal waiting to be sent: the server replays `moves` itself. */
export interface QueuedResult {
  readonly date: string;
  readonly variant: VariantId;
  readonly moves: string;
  readonly timeMs: number;
}

/** What the server told us about a result we sent (or that it already had). */
export interface SentResult {
  readonly date: string;
  readonly variant: VariantId;
  readonly moves: number;
  readonly timeMs: number;
  readonly rank: number | null;
}

export interface OutboxState {
  readonly queued: readonly QueuedResult[];
  readonly sent: Readonly<Record<string, SentResult>>;
  readonly phase: "idle" | "sending" | "offline" | "error";
  readonly errorCode: string | null;
}

export interface Outbox {
  readonly state: Signal<OutboxState>;
  hydrate(): Promise<void>;
  /** Queues a win of a daily deal and tries to send it; resolves when the attempt ends. */
  submit(result: QueuedResult): Promise<void>;
  /** Sends whatever is queued; never throws. */
  flush(): Promise<void>;
  /** Forgets queued and sent results (sign out, account deletion). */
  clear(): Promise<void>;
}

export interface OutboxDeps {
  readonly api: SolitaireApi;
  readonly storage: StorageAdapter;
  readonly enabled: () => boolean;
  readonly now: () => number;
  /** Schedules a retry after a network failure; returns a canceller. Tests inject their own. */
  readonly schedule?: ((run: () => void, delayMs: number) => () => void) | undefined;
}

/** The server takes today and the day before (UTC); anything older can never be sent. */
const GRACE_DAYS = 1;
const SENT_KEEP_DAYS = 14;
const RETRY_BASE_MS = 30_000;
const RETRY_MAX_MS = 5 * 60_000;

export const resultKey = (date: string, variant: VariantId): string => `${date}|${variant}`;

const isQueued = (value: unknown): value is QueuedResult => {
  if (typeof value !== "object" || value === null) return false;
  const row = value as Record<string, unknown>;
  return (
    typeof row.date === "string" &&
    parseDate(row.date) !== null &&
    (VARIANT_IDS as readonly string[]).includes(row.variant as string) &&
    typeof row.moves === "string" &&
    typeof row.timeMs === "number"
  );
};

interface Stored {
  readonly queued: readonly QueuedResult[];
  readonly sent: Readonly<Record<string, SentResult>>;
}

const readStored = (raw: string | null): Stored => {
  try {
    const value = JSON.parse(raw ?? "{}") as { queued?: unknown; sent?: unknown };
    const queued = Array.isArray(value.queued) ? value.queued.filter(isQueued) : [];
    const sent =
      typeof value.sent === "object" && value.sent !== null
        ? (value.sent as Record<string, SentResult>)
        : {};
    return { queued, sent };
  } catch {
    return { queued: [], sent: {} };
  }
};

export const createOutbox = (deps: OutboxDeps): Outbox => {
  const state = createSignal<OutboxState>({
    queued: [],
    sent: {},
    phase: "idle",
    errorCode: null,
  });
  let flight: Promise<void> | null = null;
  let cancelRetry: (() => void) | null = null;
  let failures = 0;

  const patch = (change: Partial<OutboxState>): void => state.set({ ...state.get(), ...change });
  const persist = (): void => {
    const { queued, sent } = state.get();
    void deps.storage.set(OUTBOX_KEY, JSON.stringify({ queued, sent })).catch(() => undefined);
  };
  const today = (): number => dayNumber(dateFromUtcMs(deps.now()));
  const expired = (date: string): boolean => {
    const parsed = parseDate(date);
    return parsed === null || today() - dayNumber(parsed) > GRACE_DAYS;
  };
  const trimSent = (sent: Readonly<Record<string, SentResult>>): Record<string, SentResult> =>
    Object.fromEntries(
      Object.entries(sent).filter(([, row]) => {
        const parsed = parseDate(row.date);
        return parsed !== null && today() - dayNumber(parsed) <= SENT_KEEP_DAYS;
      }),
    );

  const settle = (item: QueuedResult, sent: SentResult | null): void => {
    const current = state.get();
    patch({
      queued: current.queued.filter(
        (row) => resultKey(row.date, row.variant) !== resultKey(item.date, item.variant),
      ),
      sent:
        sent === null
          ? current.sent
          : { ...current.sent, [resultKey(item.date, item.variant)]: sent },
    });
    persist();
  };

  const sentFrom = (item: QueuedResult, answer: WireSubmitted | null): SentResult => ({
    date: item.date,
    variant: item.variant,
    moves: answer?.result.moves ?? 0,
    timeMs: answer?.result.timeMs ?? item.timeMs,
    rank: answer?.rank ?? null,
  });

  const scheduleRetry = (): void => {
    cancelRetry?.();
    cancelRetry = null;
    if (deps.schedule === undefined) return;
    const delay = Math.min(RETRY_MAX_MS, RETRY_BASE_MS * 2 ** Math.min(failures, 5));
    failures += 1;
    cancelRetry = deps.schedule(() => void flush(), delay);
  };

  const sendAll = async (): Promise<void> => {
    patch({ phase: "sending", errorCode: null });
    const tried = new Set<string>();
    for (;;) {
      // Re-read the queue each time: a win that lands while this runs is sent in the same pass.
      const item = state.get().queued.find((row) => !tried.has(resultKey(row.date, row.variant)));
      if (item === undefined) break;
      tried.add(resultKey(item.date, item.variant));
      if (expired(item.date)) {
        settle(item, null);
        continue;
      }
      try {
        const outcome = await deps.api.submitDaily(item);
        if (outcome.status === "accepted") settle(item, sentFrom(item, outcome.answer));
        else if (outcome.status === "duplicate") settle(item, sentFrom(item, outcome.answer));
        else settle(item, null);
        failures = 0;
      } catch (error) {
        const network = error instanceof ApiError && error.isNetwork;
        patch({
          phase: network ? "offline" : "error",
          errorCode: error instanceof ApiError ? error.code : "submit_failed",
        });
        // A 401 (signed out) is not worth retrying on a timer; the next sign-in flushes.
        if (!(error instanceof ApiError) || error.status !== 401) scheduleRetry();
        return;
      }
    }
    patch({ phase: "idle", sent: trimSent(state.get().sent) });
    persist();
  };

  const flush = (): Promise<void> => {
    if (!deps.enabled() || state.get().queued.length === 0) return Promise.resolve();
    flight ??= sendAll().finally(() => {
      flight = null;
    });
    return flight;
  };

  return {
    state,
    async hydrate() {
      const stored = readStored(await deps.storage.get(OUTBOX_KEY).catch(() => null));
      patch({ queued: stored.queued, sent: stored.sent });
    },
    async submit(result) {
      const key = resultKey(result.date, result.variant);
      const { queued, sent } = state.get();
      // The first win of a deal is the one that counts; replays are not sent again.
      if (key in sent || queued.some((row) => resultKey(row.date, row.variant) === key)) return;
      if (expired(result.date)) return;
      patch({ queued: [...queued, result] });
      persist();
      await flush();
    },
    flush,
    async clear() {
      cancelRetry?.();
      cancelRetry = null;
      failures = 0;
      state.set({ queued: [], sent: {}, phase: "idle", errorCode: null });
      await deps.storage.remove(OUTBOX_KEY).catch(() => undefined);
    },
  };
};

/** Yesterday's and today's date strings: the two days the leaderboard accepts results for. */
export const openDays = (nowMs: number): readonly string[] => {
  const today = dateFromUtcMs(nowMs);
  return [formatDate(today), formatDate(addDays(today, -1))];
};
