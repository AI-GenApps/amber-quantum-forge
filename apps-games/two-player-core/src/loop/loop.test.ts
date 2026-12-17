import { describe, expect, it } from "vitest";
import { createManualClock } from "./clock";
import { createFixedLoop } from "./fixed-loop";
import { FIXED_STEP_MS } from "./stepper";

const frames = (frameMs: number, count: number, fpsCap?: number) => {
  const clock = createManualClock(1000);
  const drawn: number[] = [];
  const loop = createFixedLoop({
    clock,
    update: () => undefined,
    render: () => void drawn.push(clock.now()),
    ...(fpsCap === undefined ? {} : { fpsCap }),
  });
  let steps = 0;
  for (let i = 0; i < count; i += 1) {
    clock.advance(frameMs);
    steps += loop.frame().steps;
  }
  return { loop, steps, drawn };
};

describe("manual clock", () => {
  it("only moves forward by advance and can be set", () => {
    const clock = createManualClock(5);
    clock.advance(10);
    expect(clock.now()).toBe(15);
    clock.set(100);
    expect(clock.now()).toBe(100);
    expect(() => clock.advance(-1)).toThrow("cannot move back");
  });
});

describe("fixed-step loop", () => {
  it("runs 60 steps per second whatever the frame rate", () => {
    for (const frameMs of [FIXED_STEP_MS, 8, 33.3, 50]) {
      const count = Math.round(1000 / frameMs);
      const { steps } = frames(frameMs, count);
      expect(Math.abs(steps - 60), `${frameMs} ms frames`).toBeLessThanOrEqual(2);
    }
  });

  it("is deterministic: the same clock readings give the same steps", () => {
    const run = () => {
      const clock = createManualClock(0);
      const seen: number[] = [];
      const loop = createFixedLoop({ clock, update: (i) => void seen.push(i) });
      for (const dt of [5, 20, 16, 40, 3, 90, 17, 17]) {
        clock.advance(dt);
        loop.frame();
      }
      return seen;
    };
    expect(run()).toEqual(run());
    expect(run().at(-1)).toBe(run().length - 1);
  });

  it("passes consecutive step indexes and reports counts", () => {
    const clock = createManualClock(0);
    const indexes: number[] = [];
    const loop = createFixedLoop({ clock, update: (i) => void indexes.push(i) });
    clock.advance(FIXED_STEP_MS * 3.5);
    expect(loop.frame().steps).toBe(3);
    expect(indexes).toEqual([0, 1, 2]);
    expect(loop.steps).toBe(3);
  });

  it("caps drawing at 30 fps but keeps updating at 60 Hz", () => {
    const capped = frames(FIXED_STEP_MS, 60, 30);
    const full = frames(FIXED_STEP_MS, 60, 60);
    expect(full.drawn.length).toBe(60);
    expect(capped.drawn.length).toBeGreaterThanOrEqual(28);
    expect(capped.drawn.length).toBeLessThanOrEqual(31);
    expect(Math.abs(capped.steps - full.steps)).toBeLessThanOrEqual(1);
  });

  it("does not replay the time spent paused", () => {
    const clock = createManualClock(0);
    let steps = 0;
    const loop = createFixedLoop({
      clock,
      update: () => {
        steps += 1;
      },
    });
    clock.advance(100);
    loop.frame();
    const before = steps;
    loop.pause();
    expect(loop.paused).toBe(true);
    clock.advance(60_000);
    expect(loop.frame()).toEqual({ steps: 0, rendered: false });
    loop.resume();
    clock.advance(FIXED_STEP_MS + 0.5);
    expect(loop.frame().steps).toBe(1);
    expect(steps).toBe(before + 1);
  });

  it("changes the fps cap and rejects a bad one", () => {
    const { loop } = frames(16, 2, 60);
    loop.setFpsCap(30);
    expect(() => loop.setFpsCap(0)).toThrow("fps must be positive");
  });
});
