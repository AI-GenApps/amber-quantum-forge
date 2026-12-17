/** Fixed-window request counter. Per process, so it bounds each serverless instance, not the fleet. */
export interface WindowLimiter {
  /** `true` when the request fits in the current window. */
  take(nowMs: number): boolean;
  retryAfterSeconds(nowMs: number): number;
}

export function createWindowLimiter(limit: number, windowMs: number): WindowLimiter {
  let windowStart = 0;
  let count = 0;
  return {
    take(nowMs) {
      if (nowMs - windowStart >= windowMs) {
        windowStart = nowMs;
        count = 0;
      }
      count += 1;
      return count <= limit;
    },
    retryAfterSeconds(nowMs) {
      return Math.max(1, Math.ceil((windowStart + windowMs - nowMs) / 1000));
    },
  };
}

/** Fixed-window counter per key (for example a player). Per process, like `WindowLimiter`. */
export interface KeyedWindowLimiter {
  /** `true` when this key's request fits in its current window. */
  take(key: string, nowMs: number): boolean;
  retryAfterSeconds(key: string, nowMs: number): number;
}

/**
 * Bounds how often each key may act: `limit` requests per `windowMs`. At most `maxKeys` windows
 * are kept; finished windows are dropped first, then the oldest, so a flood of distinct keys
 * cannot grow the map without bound (an evicted key simply starts a fresh window).
 */
export function createKeyedWindowLimiter(
  limit: number,
  windowMs: number,
  maxKeys = 10_000,
): KeyedWindowLimiter {
  const windows = new Map<string, { start: number; count: number }>();
  const prune = (nowMs: number): void => {
    for (const [key, window] of Array.from(windows.entries())) {
      if (nowMs - window.start >= windowMs) windows.delete(key);
    }
    // Map keeps insertion order, so the first keys are the oldest windows.
    for (const key of Array.from(windows.keys())) {
      if (windows.size < maxKeys) break;
      windows.delete(key);
    }
  };
  return {
    take(key, nowMs) {
      let window = windows.get(key);
      if (!window || nowMs - window.start >= windowMs) {
        if (windows.size >= maxKeys) prune(nowMs);
        window = { start: nowMs, count: 0 };
        windows.delete(key);
        windows.set(key, window);
      }
      window.count += 1;
      return window.count <= limit;
    },
    retryAfterSeconds(key, nowMs) {
      const window = windows.get(key);
      if (!window) return 1;
      return Math.max(1, Math.ceil((window.start + windowMs - nowMs) / 1000));
    },
  };
}
