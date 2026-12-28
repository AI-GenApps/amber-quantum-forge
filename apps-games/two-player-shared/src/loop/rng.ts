import { createRng, type Rng } from "@web-games/kit";

/** Seeded generator for a match round; the same seed always plays the same. */
export const makeGameRng = (seed: number): Rng => createRng(seed);

/** A fresh seed for a new match. Seeds are whole numbers so a match can be replayed from one. */
export const newMatchSeed = (random: () => number = Math.random): number =>
  Math.floor(random() * 0x1_0000_0000) >>> 0;
