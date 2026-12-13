import { generateWithCount, type TrainingPosition } from "./generate";
import type { TrainingTier } from "./tiers";

export interface ProgressiveStep {
  readonly tier: TrainingTier;
  readonly pieces: number;
  readonly studySeconds: number;
}

export const PROGRESSIVE_STEPS: readonly ProgressiveStep[] = [
  { tier: "easy", pieces: 4, studySeconds: 15 },
  { tier: "easy", pieces: 5, studySeconds: 15 },
  { tier: "easy", pieces: 6, studySeconds: 14 },
  { tier: "medium", pieces: 7, studySeconds: 13 },
  { tier: "medium", pieces: 9, studySeconds: 12 },
  { tier: "medium", pieces: 10, studySeconds: 12 },
  { tier: "hard", pieces: 12, studySeconds: 11 },
  { tier: "hard", pieces: 14, studySeconds: 10 },
  { tier: "hard", pieces: 16, studySeconds: 10 },
  { tier: "expert", pieces: 18, studySeconds: 10 },
  { tier: "expert", pieces: 21, studySeconds: 9 },
  { tier: "expert", pieces: 24, studySeconds: 9 },
  { tier: "master", pieces: 27, studySeconds: 8 },
  { tier: "master", pieces: 30, studySeconds: 8 },
  { tier: "master", pieces: 32, studySeconds: 7 },
];

export const PROMOTE_AT = 90;
export const DEMOTE_BELOW = 60;
export const DEMOTE_AFTER = 2;

export interface ProgressiveState {
  readonly step: number;
  readonly lowStreak: number;
  readonly rounds: number;
  readonly highestStep: number;
}

export type ProgressiveMove = "up" | "down" | "stay";

export const startProgressive = (): ProgressiveState => ({
  step: 0,
  lowStreak: 0,
  rounds: 0,
  highestStep: 0,
});

export const currentStep = (state: ProgressiveState): ProgressiveStep =>
  PROGRESSIVE_STEPS[state.step] as ProgressiveStep;

export const progressiveMove = (state: ProgressiveState, accuracy: number): ProgressiveMove => {
  if (accuracy >= PROMOTE_AT) return state.step < PROGRESSIVE_STEPS.length - 1 ? "up" : "stay";
  if (accuracy < DEMOTE_BELOW && state.lowStreak + 1 >= DEMOTE_AFTER) {
    return state.step > 0 ? "down" : "stay";
  }
  return "stay";
};

export const advanceProgressive = (state: ProgressiveState, accuracy: number): ProgressiveState => {
  const move = progressiveMove(state, accuracy);
  const step = move === "up" ? state.step + 1 : move === "down" ? state.step - 1 : state.step;
  const low = accuracy < DEMOTE_BELOW;
  const lowStreak = low && move !== "down" ? Math.min(state.lowStreak + 1, DEMOTE_AFTER) : 0;
  return {
    step,
    lowStreak,
    rounds: state.rounds + 1,
    highestStep: Math.max(state.highestStep, step),
  };
};

export const progressivePosition = (state: ProgressiveState, seed: number): TrainingPosition => {
  const step = currentStep(state);
  return generateWithCount(step.pieces, seed, step.tier, step.studySeconds);
};
