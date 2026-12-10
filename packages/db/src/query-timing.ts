import { AsyncLocalStorage } from "node:async_hooks";

/**
 * Per-request database timing, collected without touching any query text or
 * parameter: only counts and wall-clock durations. A request opts in with
 * `runWithDbTiming`; outside one, the instrumented client below costs one
 * `AsyncLocalStorage.getStore()` lookup per query.
 */
export interface DbTiming {
  /** Statements sent through the client (BEGIN/COMMIT/SAVEPOINT excluded). */
  queries: number;
  /** Transactions opened (`begin`), savepoints excluded. */
  transactions: number;
  /** Wall time with at least one statement in flight or a transaction
   * waiting for its connection (overlapping statements count once). */
  dbMs: number;
  /** Wall time spent waiting for a pooled connection plus `BEGIN`. */
  acquireMs: number;
  /** Longest single wait for a connection plus `BEGIN`. */
  maxAcquireMs: number;
  /** Wall time of named non-database steps (e.g. a Firestore publish). */
  spans: Record<string, number>;
  /** Internal: statements/acquires currently in flight. */
  inFlight: number;
  /** Internal: when `inFlight` last went from 0 to 1. */
  busySince: number;
}

const storage = new AsyncLocalStorage<DbTiming>();

export function createDbTiming(): DbTiming {
  return {
    queries: 0,
    transactions: 0,
    dbMs: 0,
    acquireMs: 0,
    maxAcquireMs: 0,
    spans: {},
    inFlight: 0,
    busySince: 0,
  };
}

/** Runs `operation` with `timing` collecting every query it issues. */
export function runWithDbTiming<T>(timing: DbTiming, operation: () => T): T {
  return storage.run(timing, operation);
}

export function currentDbTiming(): DbTiming | undefined {
  return storage.getStore();
}

/** Runs `operation`, adding its wall time to the current request's `name`
 * span (a no-op outside a timed request). */
export async function timeSpan<T>(name: string, operation: () => Promise<T>): Promise<T> {
  const timing = storage.getStore();
  if (!timing) return operation();
  const started = performance.now();
  try {
    return await operation();
  } finally {
    timing.spans[name] = (timing.spans[name] ?? 0) + performance.now() - started;
  }
}

function enter(timing: DbTiming, now: number): void {
  if (timing.inFlight === 0) timing.busySince = now;
  timing.inFlight += 1;
}

function leave(timing: DbTiming, now: number): void {
  timing.inFlight = Math.max(0, timing.inFlight - 1);
  if (timing.inFlight === 0) timing.dbMs += now - timing.busySince;
}

type Thenable = { then: (onFulfilled?: unknown, onRejected?: unknown) => unknown };

/** Times a postgres.js pending query from the moment it is awaited (which is
 * when postgres.js actually sends it) until it settles. */
function timeQuery<Q extends Thenable>(timing: DbTiming, query: Q): Q {
  const originalThen = query.then;
  let started = false;
  // biome-ignore lint/suspicious/noThenProperty: wraps an existing thenable (a postgres.js query) in place
  query.then = function timedThen(this: Q, onFulfilled?: unknown, onRejected?: unknown) {
    if (!started) {
      started = true;
      enter(timing, performance.now());
      return (originalThen as (a: unknown, b: unknown) => unknown).call(
        this,
        (value: unknown) => {
          leave(timing, performance.now());
          return typeof onFulfilled === "function" ? onFulfilled(value) : value;
        },
        (error: unknown) => {
          leave(timing, performance.now());
          if (typeof onRejected === "function") return onRejected(error);
          throw error;
        },
      );
    }
    return (originalThen as (a: unknown, b: unknown) => unknown).call(
      this,
      onFulfilled,
      onRejected,
    );
  } as Q["then"];
  return query;
}

type AnyFunction = (...args: unknown[]) => unknown;

export interface InstrumentOptions {
  /**
   * Send drizzle's statements as named prepared statements. drizzle-orm's
   * postgres.js driver calls `unsafe(text, params)` without options, which
   * postgres.js runs unprepared: a Parse/Describe round trip, then a
   * Bind/Execute round trip, and nothing else can be pipelined behind it on
   * the connection. Prepared (cached per connection by statement text, the
   * same default postgres.js applies to tagged-template queries), a repeat
   * statement costs one round trip and the parallel SELECTs of one
   * transaction are pipelined: measured against Neon, a transaction of six
   * SELECTs went from ~15 round trips to 3.
   */
  prepare?: boolean;
}

/**
 * Wraps a postgres.js `sql` instance (or a transaction/savepoint handle) so
 * that drizzle's calls through it are counted and timed against the current
 * request's `DbTiming`. Only `unsafe` (every drizzle statement), `begin` and
 * `savepoint` are intercepted; everything else passes straight through.
 */
export function instrumentPostgresClient<T extends object>(
  client: T,
  options: InstrumentOptions = {},
): T {
  return new Proxy(client, {
    get(target, property, receiver) {
      const value = Reflect.get(target, property, receiver) as unknown;
      if (typeof value !== "function") return value;
      if (property === "unsafe") {
        return (...args: unknown[]) => {
          const callArgs =
            options.prepare && args.length <= 2
              ? [args[0], args[1] ?? [], { prepare: true }]
              : args;
          const query = (value as AnyFunction).apply(target, callArgs) as Thenable;
          const timing = storage.getStore();
          if (!timing) return query;
          timing.queries += 1;
          return timeQuery(timing, query);
        };
      }
      if (property === "begin") {
        return (...args: unknown[]) => {
          const timing = storage.getStore();
          const callbackIndex = args.findIndex((arg) => typeof arg === "function");
          if (callbackIndex < 0) return (value as AnyFunction).apply(target, args);
          const callback = args[callbackIndex] as AnyFunction;
          const requested = performance.now();
          if (timing) {
            timing.transactions += 1;
            enter(timing, requested);
          }
          let acquired = false;
          const markAcquired = () => {
            if (acquired || !timing) return;
            acquired = true;
            const now = performance.now();
            const waited = now - requested;
            timing.acquireMs += waited;
            timing.maxAcquireMs = Math.max(timing.maxAcquireMs, waited);
            leave(timing, now);
          };
          const wrapped = [...args];
          wrapped[callbackIndex] = (transaction: object) => {
            markAcquired();
            return callback(instrumentPostgresClient(transaction, options));
          };
          const result = (value as AnyFunction).apply(target, wrapped) as Promise<unknown>;
          // A failed connect never reaches the callback: close the interval.
          return Promise.resolve(result).finally(markAcquired);
        };
      }
      if (property === "savepoint") {
        return (...args: unknown[]) => {
          const wrapped = args.map((arg) =>
            typeof arg === "function"
              ? (savepoint: object) =>
                  (arg as AnyFunction)(instrumentPostgresClient(savepoint, options))
              : arg,
          );
          return (value as AnyFunction).apply(target, wrapped);
        };
      }
      return value;
    },
  });
}
