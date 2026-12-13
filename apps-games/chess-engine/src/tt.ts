import { MATE_BOUND } from "./types";

export const BOUND_NONE = 0;
export const BOUND_UPPER = 1;
export const BOUND_LOWER = 2;
export const BOUND_EXACT = 3;

const BYTES_PER_ENTRY = 12;

// Transposition table: one slot per index, verified with the high 32 bits of the position key.
export class TranspositionTable {
  mask = 0;
  keys = new Int32Array(0);
  moves = new Int32Array(0);
  scores = new Int16Array(0);
  evals = new Int16Array(0);
  depths = new Int8Array(0);
  flags = new Uint8Array(0);
  age = 0;

  constructor(megabytes: number) {
    this.resize(megabytes);
  }

  resize(megabytes: number): void {
    const wanted = Math.max(1, Math.floor((megabytes * 1024 * 1024) / BYTES_PER_ENTRY));
    let size = 1024;
    while (size * 2 <= wanted) size *= 2;
    this.mask = size - 1;
    this.keys = new Int32Array(size);
    this.moves = new Int32Array(size);
    this.scores = new Int16Array(size);
    this.evals = new Int16Array(size);
    this.depths = new Int8Array(size);
    this.flags = new Uint8Array(size);
    this.age = 0;
  }

  clear(): void {
    this.keys.fill(0);
    this.moves.fill(0);
    this.scores.fill(0);
    this.evals.fill(0);
    this.depths.fill(0);
    this.flags.fill(0);
    this.age = 0;
  }

  newSearch(): void {
    this.age = (this.age + 1) & 63;
  }

  hashfull(): number {
    let filled = 0;
    const sample = Math.min(1000, this.mask + 1);
    for (let i = 0; i < sample; i++) if ((this.flags[i] as number) & 3) filled++;
    return Math.round((filled * 1000) / sample);
  }

  store(
    lo: number,
    hi: number,
    depth: number,
    score: number,
    bound: number,
    move: number,
    evalScore: number,
    ply: number,
  ): void {
    const index = lo & this.mask;
    const oldFlags = this.flags[index] as number;
    const same = this.keys[index] === hi && (oldFlags & 3) !== 0;
    if (!same && (oldFlags & 3) !== 0) {
      const oldAge = oldFlags >> 2;
      if (oldAge === this.age && (this.depths[index] as number) > depth + 3) return;
    }
    let stored = score;
    if (score > MATE_BOUND) stored = score + ply;
    else if (score < -MATE_BOUND) stored = score - ply;
    if (!same || move !== 0) this.moves[index] = move;
    this.keys[index] = hi;
    this.scores[index] = stored;
    this.evals[index] = evalScore;
    this.depths[index] = depth;
    this.flags[index] = bound | (this.age << 2);
  }

  probe(lo: number, hi: number): number {
    const index = lo & this.mask;
    return (this.flags[index] as number) & 3 && this.keys[index] === hi ? index : -1;
  }

  scoreAt(index: number, ply: number): number {
    const score = this.scores[index] as number;
    if (score > MATE_BOUND) return score - ply;
    if (score < -MATE_BOUND) return score + ply;
    return score;
  }
}
