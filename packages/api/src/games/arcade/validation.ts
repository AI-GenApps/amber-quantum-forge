import { fnv1a, MAX_DISPLAY_NAME_LENGTH } from "@web-games/arcade-contract";
import { ArcadeError } from "./errors";

export const asObject = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

// The flags sit in a variable because the web app type-checks this package with a target that
// rejects a literal /u flag (it runs fine on every supported runtime).
const UNICODE_FLAG = "u";
const NAME_PATTERN = new RegExp("^[\\p{L}\\p{N}][\\p{L}\\p{N}\\p{M} _.'-]*$", UNICODE_FLAG);

/**
 * The display name of `PUT /profile`: a string of letters, digits, spaces and `_ . ' -`, trimmed and
 * at most `MAX_DISPLAY_NAME_LENGTH` long; null or an empty string clears it.
 */
export const parseDisplayName = (body: Record<string, unknown>): string | null => {
  const raw = body.displayName;
  if (raw === null) return null;
  if (typeof raw !== "string") {
    throw new ArcadeError("bad_request", "displayName must be a string or null");
  }
  const name = raw.trim().replace(/\s+/g, " ");
  if (name.length === 0) return null;
  if (Array.from(name).length > MAX_DISPLAY_NAME_LENGTH || !NAME_PATTERN.test(name)) {
    throw new ArcadeError(
      "bad_request",
      `displayName must be 1 to ${MAX_DISPLAY_NAME_LENGTH} letters, digits, spaces or _ . ' -`,
    );
  }
  return name;
};

/** What the leaderboard shows for a player without a display name; stable and reveals no uid. */
export const fallbackDisplayName = (uid: string): string =>
  `Player ${String(fnv1a(uid) % 10000).padStart(4, "0")}`;

/** Fixed-window limiter per key, in process memory: protects the replay CPU, not a security boundary. */
export class RateLimiter {
  private readonly hits = new Map<string, { windowStart: number; count: number }>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
  ) {}

  /** True when the call is allowed. */
  take(key: string, now: number): boolean {
    const entry = this.hits.get(key);
    if (!entry || now - entry.windowStart >= this.windowMs) {
      if (this.hits.size > 5000) this.hits.clear();
      this.hits.set(key, { windowStart: now, count: 1 });
      return true;
    }
    entry.count += 1;
    return entry.count <= this.limit;
  }
}
