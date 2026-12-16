import { HULL_IDS } from "./hulls";
import type { HullId } from "./types";

/** A fixed hash of (sequence seed, index), so both seats and both bots agree on every piece. */
const mix = (seed: number, index: number): number => {
  let h = (seed ^ Math.imul(index + 1, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
};

/** The hull of the index-th piece of a round (0-based). */
export const hullAt = (sequence: number, index: number): HullId =>
  HULL_IDS[mix(sequence, index) % HULL_IDS.length] as HullId;
