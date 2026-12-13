import type { GameState, Move } from "../types";

export type SolveStatus = "winnable" | "unwinnable" | "unknown";

export interface SolveResult {
  readonly status: SolveStatus;
  readonly moves: readonly Move[];
  readonly nodes: number;
}

export interface SolveOptions {
  readonly budget?: number;
}

export interface Successor {
  readonly moves: readonly Move[];
  readonly state: GameState;
}
