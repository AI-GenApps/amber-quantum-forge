/// Lightweight per-request timing for the Ludo routes: a `Server-Timing`
/// response header and one structured log line per request. Only durations,
/// counts and a normalized route are recorded: never a token, a subject, a
/// request body or query text.
import { createDbTiming, currentDbTiming, runWithDbTiming } from "@repo/db";
import type { MiddlewareHandler } from "hono";

/** Random per module load, so logs show which requests shared a (Fluid)
 * function instance and which one paid for a cold start. */
const INSTANCE_ID = Math.random().toString(36).slice(2, 8);
let instanceRequests = 0;
let inFlight = 0;

/** A production request is logged only at or above this total; debug and
 * staging requests are always logged. */
const PRODUCTION_LOG_MIN_MS = 500;

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
const ROOM_CODE = /\/rooms\/[A-Za-z0-9]{4,12}(?=\/|$)/;
const IDEMPOTENCY_KEY = /\/by-key\/[^/]+/;

/** Path with ids replaced, e.g. `/debug/matches/:id/state`. */
export function normalizeLudoRoute(path: string): string {
  return path
    .replace(/^.*\/games\/ludo(?=\/)/, "")
    .replace(UUID, ":id")
    .replace(ROOM_CODE, "/rooms/:code")
    .replace(IDEMPOTENCY_KEY, "/by-key/:key");
}

function round(ms: number): number {
  return Math.round(ms * 10) / 10;
}

export interface LudoRequestTimingOptions {
  /** Test seam; defaults to `console.log`. */
  log?: (line: string) => void;
}

export function ludoRequestTiming(options: LudoRequestTimingOptions = {}): MiddlewareHandler {
  const log =
    options.log ??
    ((line: string) => {
      if (process.env.NODE_ENV !== "test") console.log(line);
    });
  return async (c, next) => {
    // Nested mounts (`/games/ludo` also matches `/games/ludo/cron/*`): the
    // outermost middleware owns the request.
    if (currentDbTiming()) return next();
    const started = performance.now();
    const timing = createDbTiming();
    instanceRequests += 1;
    const requestIndex = instanceRequests;
    const concurrent = inFlight;
    inFlight += 1;
    try {
      await runWithDbTiming(timing, () => next());
    } finally {
      inFlight -= 1;
    }
    const total = performance.now() - started;
    c.header(
      "Server-Timing",
      [
        `total;dur=${round(total)}`,
        `db;dur=${round(timing.dbMs)};desc="q=${timing.queries} tx=${timing.transactions}"`,
        `acquire;dur=${round(timing.acquireMs)}`,
        `app;dur=${round(Math.max(0, total - timing.dbMs))}`,
        ...Object.entries(timing.spans).map(([name, ms]) => `${name};dur=${round(ms)}`),
      ].join(", "),
    );
    const route = normalizeLudoRoute(c.req.path);
    const production = route.startsWith("/production/");
    if (production && total < PRODUCTION_LOG_MIN_MS) return;
    log(
      JSON.stringify({
        event: "ludo_request_timing",
        method: c.req.method,
        route,
        status: c.res.status,
        total_ms: round(total),
        db_ms: round(timing.dbMs),
        acquire_ms: round(timing.acquireMs),
        max_acquire_ms: round(timing.maxAcquireMs),
        queries: timing.queries,
        spans: Object.fromEntries(
          Object.entries(timing.spans).map(([name, ms]) => [name, round(ms)]),
        ),
        transactions: timing.transactions,
        instance: INSTANCE_ID,
        instance_request: requestIndex,
        concurrent,
      }),
    );
  };
}
