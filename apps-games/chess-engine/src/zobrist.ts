// Deterministic 64-bit Zobrist keys, stored as two 32-bit halves.

let seed = 0x2545f491;
const next = (): number => {
  seed ^= seed << 13;
  seed ^= seed >>> 17;
  seed ^= seed << 5;
  return seed | 0;
};

const fill = (size: number): Int32Array => {
  const out = new Int32Array(size);
  for (let i = 0; i < size; i++) out[i] = next();
  return out;
};

export const PIECE_LO = fill(16 * 128);
export const PIECE_HI = fill(16 * 128);
export const CASTLE_LO = fill(16);
export const CASTLE_HI = fill(16);
export const EP_LO = fill(8);
export const EP_HI = fill(8);
export const SIDE_LO = next();
export const SIDE_HI = next();
