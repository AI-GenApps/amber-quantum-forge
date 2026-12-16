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
