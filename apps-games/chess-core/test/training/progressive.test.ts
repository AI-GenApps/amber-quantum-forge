import { describe, expect, it } from "vitest";
import {
  advanceProgressive,
  currentStep,
  PROGRESSIVE_STEPS,
  type ProgressiveState,
  progressiveMove,
  progressivePosition,
  startProgressive,
} from "../../src/training/progressive";
import { TRAINING_TIERS } from "../../src/training/tiers";

const run = (accuracies: readonly number[]): ProgressiveState =>
  accuracies.reduce(advanceProgressive, startProgressive());

describe("progressive ladder", () => {
  it("starts on Easy with the fewest pieces", () => {
    const state = startProgressive();
    expect(currentStep(state)).toMatchObject({ tier: "easy", pieces: 4, studySeconds: 15 });
    expect(state).toEqual({ step: 0, lowStreak: 0, rounds: 0, highestStep: 0 });
  });

  it("only adds pieces and never lengthens the study time going up", () => {
    for (let index = 1; index < PROGRESSIVE_STEPS.length; index++) {
      const previous = PROGRESSIVE_STEPS[index - 1];
      const step = PROGRESSIVE_STEPS[index];
      expect(step?.pieces).toBeGreaterThan(previous?.pieces ?? 0);
      expect(step?.studySeconds).toBeLessThanOrEqual(previous?.studySeconds ?? 0);
    }
  });

  it("keeps every step inside its own tier piece range", () => {
    for (const step of PROGRESSIVE_STEPS) {
      const config = TRAINING_TIERS.find((tier) => tier.tier === step.tier);
      expect(step.pieces).toBeGreaterThanOrEqual(config?.minPieces ?? 99);
      expect(step.pieces).toBeLessThanOrEqual(config?.maxPieces ?? 0);
    }
  });

  it("covers all five tiers", () => {
    expect(new Set(PROGRESSIVE_STEPS.map((step) => step.tier)).size).toBe(5);
  });
});

describe("progressive state machine", () => {
  it("moves up a step at 90 or more", () => {
    expect(run([90]).step).toBe(1);
    expect(run([100, 95, 90]).step).toBe(3);
  });

  it("stays put between 60 and 89", () => {
    expect(run([89]).step).toBe(0);
    expect(run([100, 60]).step).toBe(1);
    expect(run([100, 75]).step).toBe(1);
  });

  it("moves down only after two rounds below 60 in a row", () => {
    expect(run([100, 100, 59]).step).toBe(2);
    expect(run([100, 100, 59, 59]).step).toBe(1);
  });

  it("does not count non-consecutive low rounds", () => {
    expect(run([100, 100, 40, 70, 40]).step).toBe(2);
    expect(run([100, 100, 40, 95, 40]).step).toBe(3);
  });

  it("needs a fresh pair of low rounds after dropping a step", () => {
    const afterDrop = run([100, 100, 10, 10]);
    expect(afterDrop.step).toBe(1);
    expect(afterDrop.lowStreak).toBe(0);
    expect(advanceProgressive(afterDrop, 10).step).toBe(1);
    expect(advanceProgressive(advanceProgressive(afterDrop, 10), 10).step).toBe(0);
  });

  it("never goes below the first step or above the last", () => {
    expect(run([0, 0, 0, 0, 0, 0]).step).toBe(0);
    const top = run(new Array(40).fill(100));
    expect(top.step).toBe(PROGRESSIVE_STEPS.length - 1);
    expect(advanceProgressive(top, 100).step).toBe(PROGRESSIVE_STEPS.length - 1);
  });

  it("tracks rounds and the highest step reached", () => {
    const state = run([100, 100, 100, 0, 0]);
    expect(state.rounds).toBe(5);
    expect(state.highestStep).toBe(3);
    expect(state.step).toBe(2);
  });

  it("does not mutate the previous state", () => {
    const before = startProgressive();
    advanceProgressive(before, 100);
    expect(before).toEqual(startProgressive());
  });

  it("previews the move without applying it", () => {
    expect(progressiveMove(startProgressive(), 95)).toBe("up");
    expect(progressiveMove(startProgressive(), 70)).toBe("stay");
    expect(progressiveMove({ ...startProgressive(), step: 3, lowStreak: 1 }, 10)).toBe("down");
    expect(progressiveMove({ ...startProgressive(), step: 3, lowStreak: 0 }, 10)).toBe("stay");
  });

  it("generates a deterministic position for the current step", () => {
    const state = run([100, 100, 100, 100]);
    const position = progressivePosition(state, 77);
    expect(position).toEqual(progressivePosition(state, 77));
    expect(position.pieces).toBe(currentStep(state).pieces);
    expect(position.studySeconds).toBe(currentStep(state).studySeconds);
  });
});
