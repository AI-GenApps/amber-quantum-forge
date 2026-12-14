import {
  type GameState,
  type SolveResult,
  STUCK_BUDGET,
  solveStateSteps,
  stateKey,
} from "@web-games/solitaire-core";
import type { SolveRequest, SolveResponse } from "./stuckSolve";

/** The slice of `Worker` the checker uses, so tests can stand in for it. */
export interface WorkerLike {
  onmessage: ((event: { data: SolveResponse }) => void) | null;
  onerror: ((event: unknown) => void) | null;
  postMessage(message: SolveRequest): void;
  terminate(): void;
}

type Timer = (run: () => void) => () => void;

/** Starts a one-shot timer and returns a way to cancel it. */
type Clock = (run: () => void, ms: number) => () => void;

export interface CheckerOptions {
  /** Returns a worker, or null where workers do not exist (tests, old webviews). */
  readonly createWorker?: () => WorkerLike | null;
  /** Schedules one slice of the fallback run and returns a way to cancel it. */
  readonly defer?: Timer;
  readonly budget?: number;
  /** How long a request may wait for the worker before it is given up and the worker replaced. */
  readonly timeoutMs?: number;
  /** The timer for that limit. */
  readonly clock?: Clock;
}

export interface StuckChecker {
  /**
   * Solves `state` without blocking input. A newer call or `cancel` abandons the request: its
   * promise then resolves to null. The worker is kept (starting one costs more than a search) and
   * a late reply for an abandoned request is not delivered, though its answer is remembered.
   * `dispose`, or a request that waits longer than `timeoutMs`, terminates the worker.
   */
  solve(state: GameState): Promise<SolveResult | null>;
  cancel(): void;
  dispose(): void;
}

const CACHE_LIMIT = 24;
/** The slowest search seen is under 2 s; this only catches a worker that has hung. */
export const WORKER_TIMEOUT_MS = 8000;

const defaultWorker = (): WorkerLike | null => {
  if (typeof Worker !== "function") return null;
  try {
    return new Worker(new URL("./stuck.worker.ts", import.meta.url), {
      type: "module",
    }) as unknown as WorkerLike;
  } catch {
    return null;
  }
};

const defaultDefer: Timer = (run) => {
  const handle = setTimeout(run, 0);
  return () => clearTimeout(handle);
};

const defaultClock: Clock = (run, ms) => {
  const handle = setTimeout(run, ms);
  return () => clearTimeout(handle);
};

interface Pending {
  readonly id: number;
  readonly resolve: (result: SolveResult | null) => void;
  stop: () => void;
}

export const createStuckChecker = (options: CheckerOptions = {}): StuckChecker => {
  const makeWorker = options.createWorker ?? defaultWorker;
  const defer = options.defer ?? defaultDefer;
  const budget = options.budget ?? STUCK_BUDGET;
  const timeoutMs = options.timeoutMs ?? WORKER_TIMEOUT_MS;
  const clock = options.clock ?? defaultClock;
  const cache = new Map<string, SolveResult>();
  let worker: WorkerLike | null = null;
  let workerFailed = false;
  let pending: Pending | null = null;
  let counter = 0;
  /** Position keys of the requests the worker has not answered yet, by request id. */
  const asked = new Map<number, string>();

  const remember = (key: string, result: SolveResult): void => {
    cache.set(key, result);
    if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value as string);
  };

  const killWorker = (): void => {
    worker?.terminate();
    worker = null;
    asked.clear();
  };

  const abandon = (): void => {
    const current = pending;
    pending = null;
    if (current === null) return;
    current.stop();
    current.resolve(null);
  };

  /** Fallback: the same search, one attempt per timer tick, so input and painting get turns. */
  const runChunked = (state: GameState, key: string, entry: Pending): void => {
    const steps = solveStateSteps(state, { budget });
    let cancel: () => void = () => undefined;
    const tick = (): void => {
      if (pending !== entry) return;
      const step = steps.next();
      if (!step.done) {
        cancel = defer(tick);
        return;
      }
      pending = null;
      remember(key, step.value);
      entry.resolve(step.value);
    };
    entry.stop = () => cancel();
    cancel = defer(tick);
  };

  const runInWorker = (state: GameState, key: string, entry: Pending): boolean => {
    if (workerFailed) return false;
    try {
      worker ??= makeWorker();
    } catch {
      worker = null;
    }
    const active = worker;
    if (active === null) return false;
    // Replies carry the id of the request they answer, so an abandoned one is told apart.
    active.onmessage = (event) => {
      const { id, result } = event.data;
      const askedKey = asked.get(id);
      if (askedKey === undefined) return;
      asked.delete(id);
      remember(askedKey, result);
      if (pending?.id !== id) return;
      const current = pending;
      pending = null;
      current.stop();
      current.resolve(result);
    };
    active.onerror = () => {
      workerFailed = true;
      killWorker();
      if (pending === null) return;
      pending.stop();
      runChunked(state, key, pending);
    };
    asked.set(entry.id, key);
    const stopTimer = clock(() => {
      if (pending !== entry) return;
      // The worker has not answered in a long time: replace it for the next request.
      killWorker();
      abandon();
    }, timeoutMs);
    entry.stop = stopTimer;
    active.postMessage({ id: entry.id, state, budget });
    return true;
  };

  return {
    solve(state) {
      abandon();
      const key = stateKey(state);
      const cached = cache.get(key);
      if (cached !== undefined) return Promise.resolve(cached);
      return new Promise<SolveResult | null>((resolve) => {
        const entry: Pending = { id: ++counter, resolve, stop: () => undefined };
        pending = entry;
        if (!runInWorker(state, key, entry)) runChunked(state, key, entry);
      });
    },
    cancel: abandon,
    dispose() {
      abandon();
      killWorker();
    },
  };
};
