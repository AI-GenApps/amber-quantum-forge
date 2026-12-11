import type { TranspositionTable } from "./tt";

export const MATE = 30000;
export const INFINITY = 32000;
export const MAX_PLY = 64;
export const MATE_BOUND = MATE - MAX_PLY;

export interface SearchConfig {
  readonly maxDepth: number;
  readonly quiescenceDepth: number;
  readonly killers: boolean;
  readonly history: boolean;
  readonly checkExtension: boolean;
  readonly iterative: boolean;
  readonly transposition: boolean;
  readonly extras: boolean;
  readonly nodeBudget: number;
  readonly margin: number;
}

export interface SearchState {
  readonly config: SearchConfig;
  readonly table: TranspositionTable | null;
  readonly killers: Int32Array;
  readonly history: Int32Array;
  readonly path: Int32Array;
  readonly prior: ReadonlySet<number>;
  nodes: number;
  aborted: boolean;
}
