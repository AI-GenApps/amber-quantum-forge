import type { Color } from "../types";

export type ObjectiveType = "mate" | "win-material" | "promote" | "stalemate" | "draw";

export interface Objective {
  readonly type: ObjectiveType;
  readonly n: number;
  readonly minGain?: number;
}

export type ChapterId = 1 | 2 | 3 | 4;

export type Symmetry = "identity" | "mirror" | "swap" | "both";

export interface Puzzle {
  readonly id: string;
  readonly chapter: ChapterId;
  readonly index: number;
  readonly title: string;
  readonly theme: string;
  readonly band: 1 | 2 | 3 | 4 | 5;
  readonly fen: string;
  readonly side: Color;
  readonly objective: Objective;
  readonly solution: readonly string[];
  readonly alternates?: readonly string[];
}

export interface Chapter {
  readonly id: ChapterId;
  readonly name: string;
  readonly blurb: string;
  readonly unlockStars: number;
  readonly backdrop: string;
}

export interface PuzzleVariant {
  readonly puzzleId: string;
  readonly symmetry: Symmetry;
  readonly chapter: ChapterId;
  readonly fen: string;
  readonly side: Color;
  readonly objective: Objective;
  readonly puzzle: Puzzle;
}

export const SYMMETRIES: readonly Symmetry[] = ["identity", "mirror", "swap", "both"];

export const mateIn = (n: number): Objective => ({ type: "mate", n });
export const winMaterialIn = (n: number, minGain: number): Objective => ({
  type: "win-material",
  n,
  minGain,
});
export const promoteIn = (n: number): Objective => ({ type: "promote", n });
export const stalemateIn = (n: number): Objective => ({ type: "stalemate", n });
export const drawIn = (n: number): Objective => ({ type: "draw", n });

export const objectiveLabel = (objective: Objective): string => `${objective.type}-in-${objective.n}`;
