/** FNV-1a (32-bit) over UTF-16 code units, then a final avalanche mix. */
export function hashSeed(seed: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/**
 * Seeded PRNG (mulberry32). Returns a function producing uniform numbers in
 * [0, 1). The same seed always yields the same sequence, so personas and
 * think times replay identically across retries and instances.
 */
export function createRng(seed: string): () => number {
  let state = hashSeed(seed);
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Uniform integer in [min, max], both inclusive. */
export function randomInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

/** Picks one element. Throws on an empty list rather than returning `undefined`. */
export function pickOne<T>(rng: () => number, items: readonly T[]): T {
  if (items.length === 0) throw new RangeError("pickOne: empty list");
  return items[Math.floor(rng() * items.length)] as T;
}
