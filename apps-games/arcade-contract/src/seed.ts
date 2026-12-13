/** A 32-bit unsigned integer that fully determines a game's random draws. */
export type Seed = number;

/** FNV-1a over the UTF-16 code units of `text`, as an unsigned 32-bit integer. */
export const fnv1a = (text: string): number => {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
};

/** Coerces any finite number to a valid seed. */
export const toSeed = (value: number): Seed => (Number.isFinite(value) ? value >>> 0 : 0);

/** True for a real calendar date written `YYYY-MM-DD` (UTC, no time part). */
export const isUtcDate = (value: unknown): value is string => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number) as [number, number, number];
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
};

/** The UTC calendar date (`YYYY-MM-DD`) of a timestamp in milliseconds. */
export const utcDateOf = (ms: number): string => new Date(ms).toISOString().slice(0, 10);

/**
 * The seed of a game's daily board. Every core exports `dailySeed(utcDate)` as
 * `dailySeedFor(GAME_ID, utcDate)`, so the client and the server derive the same board.
 * Throws `RangeError` for anything that is not a `YYYY-MM-DD` date.
 */
export const dailySeedFor = (gameId: string, utcDate: string): Seed => {
  if (!isUtcDate(utcDate)) throw new RangeError(`not a UTC date: ${String(utcDate)}`);
  return fnv1a(`${gameId}:daily:${utcDate}`);
};
