import { createFixedLoop, createManualClock, FIXED_STEP_MS } from "@web-games/two-player-core";
import { describe, expect, it } from "vitest";
import { type FrameScheduler, makeGameRng, newMatchSeed, runFrames } from "../src/loop";

describe("frame runner", () => {
  const manual = () => {
    let pending: (() => void) | null = null;
    let scheduled = 0;
    const schedule: FrameScheduler = (callback) => {
      pending = callback;
      scheduled += 1;
      return () => {
        pending = null;
      };
    };
    return {
      schedule,
      fire: () => pending?.(),
      scheduled: () => scheduled,
      hasPending: () => pending !== null,
    };
  };

  it("runs one loop frame per display frame until stopped", () => {
    const clock = createManualClock(0);
    const steps: number[] = [];
    const loop = createFixedLoop({ clock, update: (i) => void steps.push(i) });
    const frames = manual();
    const stop = runFrames(loop, frames.schedule);
    for (let i = 0; i < 3; i += 1) {
      clock.advance(FIXED_STEP_MS + 0.01);
      frames.fire();
    }
    expect(steps).toEqual([0, 1, 2]);
    stop();
    expect(frames.hasPending()).toBe(false);
    clock.advance(1000);
    frames.fire();
    expect(steps).toHaveLength(3);
  });
});

describe("seeded rng and match seeds", () => {
  it("gives the same sequence for the same seed", () => {
    const a = makeGameRng(42);
    const b = makeGameRng(42);
    const draw = (rng: ReturnType<typeof makeGameRng>) => [rng.int(100), rng.int(100), rng.next()];
    expect(draw(a)).toEqual(draw(b));
    expect(draw(makeGameRng(43))).not.toEqual(draw(makeGameRng(42)));
  });

  it("makes whole-number seeds from a random source", () => {
    expect(newMatchSeed(() => 0)).toBe(0);
    expect(newMatchSeed(() => 0.5)).toBe(2147483648);
    expect(Number.isInteger(newMatchSeed())).toBe(true);
  });
});
