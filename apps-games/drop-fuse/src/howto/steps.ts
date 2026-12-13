import type { DiagramPart } from "./Diagram";

export interface HowToStep {
  readonly title: string;
  readonly body: string;
  readonly diagram: readonly DiagramPart[];
  readonly caption: string;
}

/** Keys of the four rule steps; copy lives in `copy/screens.ts`. */
export const STEP_KEYS = ["step1", "step2", "step3", "step4"] as const;

export const STEP_DIAGRAMS: Readonly<Record<(typeof STEP_KEYS)[number], readonly DiagramPart[]>> = {
  step1: [2, "down"],
  step2: [3, 3, "->", 4],
  step3: [2, 2, "->", 3, "->", 4],
  step4: [5, 6, 7, "down"],
};
