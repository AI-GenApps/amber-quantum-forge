import { describe, expect, it } from "vitest";
import { createStepper, FIXED_STEP_MS, MAX_STEPS_PER_FRAME } from "../src/loop";

describe("fixed-step stepper", () => {
  it("runs one step per 1/60 s and carries the remainder", () => {
    const stepper = createStepper();
    expect(stepper.advance(FIXED_STEP_MS * 0.5)).toBe(0);
    expect(stepper.alpha()).toBeCloseTo(0.5);
    expect(stepper.advance(FIXED_STEP_MS * 0.75)).toBe(1);
    expect(stepper.alpha()).toBeCloseTo(0.25);
  });

  it("is steady at a different frame rate", () => {
    const stepper = createStepper(10);
    const total = Array.from({ length: 100 }, () => stepper.advance(16)).reduce((a, b) => a + b, 0);
    expect(total).toBe(160);
  });

  it("caps a long frame instead of replaying all of it", () => {
    const stepper = createStepper();
    expect(stepper.advance(10_000)).toBe(MAX_STEPS_PER_FRAME);
    expect(stepper.alpha()).toBe(0);
  });

  it("ignores zero, negative and non-finite time and can be reset", () => {
    const stepper = createStepper();
    expect(stepper.advance(0)).toBe(0);
    expect(stepper.advance(-5)).toBe(0);
    expect(stepper.advance(Number.NaN)).toBe(0);
    stepper.advance(FIXED_STEP_MS * 0.9);
    stepper.reset();
    expect(stepper.alpha()).toBe(0);
  });

  it("rejects a bad configuration with a clear message", () => {
    expect(() => createStepper(0)).toThrow("stepMs must be positive");
    expect(() => createStepper(10, 0)).toThrow("maxSteps must be at least 1");
  });
});
