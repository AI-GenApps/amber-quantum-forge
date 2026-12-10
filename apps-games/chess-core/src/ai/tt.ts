export const TT_EXACT = 1;
export const TT_LOWER = 2;
export const TT_UPPER = 3;

export interface TranspositionTable {
  readonly mask: number;
  readonly keys: Int32Array;
  readonly scores: Int32Array;
  readonly depths: Int8Array;
  readonly flags: Uint8Array;
  readonly moves: Int32Array;
}

export const createTable = (bits: number): TranspositionTable => {
  const size = 1 << bits;
  return {
    mask: size - 1,
    keys: new Int32Array(size),
    scores: new Int32Array(size),
    depths: new Int8Array(size),
    flags: new Uint8Array(size),
    moves: new Int32Array(size),
  };
};

export const probe = (table: TranspositionTable, hash: number): number => {
  const index = hash & table.mask;
  return table.flags[index] !== 0 && table.keys[index] === hash ? index : -1;
};

export const store = (
  table: TranspositionTable,
  hash: number,
  depth: number,
  score: number,
  flag: number,
  move: number,
): void => {
  const index = hash & table.mask;
  table.keys[index] = hash;
  table.scores[index] = score;
  table.depths[index] = depth;
  table.flags[index] = flag;
  table.moves[index] = move;
};
