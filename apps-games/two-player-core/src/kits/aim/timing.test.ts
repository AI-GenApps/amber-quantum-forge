import { describe, expect, it } from "vitest";
import { createTimingBar, judgeTiming, stopTiming, ticksAtCenter, timingPosition } from "./timing";

const bar = createTimingBar({ period: 60, center: 0.5, perfectWidth: 0.06, goodWidth: 0.2 });

describe("timing bar", () => {
  it("sweeps out and back as a triangle wave", () => {
    expect(timingPosition(bar, 0)).toBe(0);
    expect(timingPosition(bar, 15)).toBeCloseTo(0.5);
    expect(timingPosition(bar, 30)).toBeCloseTo(1);
    expect(timingPosition(bar, 45)).toBeCloseTo(0.5);
    expect(timingPosition(bar, 60)).toBeCloseTo(0);
    expect(timingPosition(bar, 75)).toBeCloseTo(0.5);
  });

  it("honours a start step and negative steps", () => {
    const late = createTimingBar({ ...bar, startTick: 10 });
    expect(timingPosition(late, 10)).toBe(0);
    expect(timingPosition(late, 40)).toBeCloseTo(1);
    expect(timingPosition(bar, -15)).toBeCloseTo(0.5);
  });

  it("judges perfect, good and miss", () => {
    expect(judgeTiming(bar, 0.5)).toMatchObject({ zone: "perfect", accuracy: 1, offset: 0 });
    expect(judgeTiming(bar, 0.56).zone).toBe("good");
    expect(judgeTiming(bar, 0.42).zone).toBe("good");
    expect(judgeTiming(bar, 0.2)).toMatchObject({ zone: "miss", accuracy: 0 });
    const good = judgeTiming(bar, 0.45);
    expect(good.accuracy).toBeCloseTo(0.5);
    expect(good.offset).toBeCloseTo(-0.05);
  });

  it("judges a press by the step it happened on", () => {
    expect(stopTiming(bar, 15).zone).toBe("perfect");
    expect(stopTiming(bar, 0).zone).toBe("miss");
  });

  it("lists the steps at which a bot should press", () => {
    const steps = ticksAtCenter(bar, 5);
    expect(steps).toEqual([15, 45, 75, 105, 135]);
    for (const tick of steps) expect(stopTiming(bar, tick).zone).toBe("perfect");
    const off = createTimingBar({ ...bar, center: 0.8, startTick: 3 });
    for (const tick of ticksAtCenter(off, 4)) expect(stopTiming(off, tick).zone).toBe("perfect");
    expect(ticksAtCenter(bar, 1)).toEqual([15]);
  });

  it("rejects bad configs", () => {
    expect(() => createTimingBar({ ...bar, period: 1 })).toThrow("period");
    expect(() => createTimingBar({ ...bar, center: 2 })).toThrow("center");
    expect(() => createTimingBar({ ...bar, perfectWidth: 0 })).toThrow("widths");
    expect(() => createTimingBar({ ...bar, goodWidth: 0.01 })).toThrow("widths");
  });
});
