/**
 * Integer mulberry32, identical to the stream of `rngNext` in `@web-games/arcade-contract` (the
 * test checks it), but returning the raw unsigned 32-bit draw so the simulation never touches a
 * float. The generator state is one integer kept in the battle.
 */
export const rngStart = (seed: number): number => seed >>> 0;

/** Advances the state; read the draw with {@link rngDraw}. */
export const rngAdvance = (state: number): number => (state + 0x6d2b79f5) >>> 0;

/** The unsigned 32-bit draw belonging to an advanced state. */
export const rngDraw = (advanced: number): number => {
  let t = advanced;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return (t ^ (t >>> 14)) >>> 0;
};

/** Draws an integer in [0, bound) from the battle's generator and advances it. */
export const draw = (b: { rng: number }, bound: number): number => {
  b.rng = rngAdvance(b.rng);
  return rngDraw(b.rng) % bound;
};
