import { describe, expect, it } from "vitest";
import { createManualClock } from "../../loop/clock";
import { tickClock } from "./clock";
import { formatReaction, msToTicks, rateReaction, ticksToMs } from "./rating";
import { createCueScheduler, drawDelay, planDelays } from "./scheduler";

const { createRng } = await import("@web-games/kit");
const range = { min: 1000, max: 3000 };

describe("delays", () => {
  it("draws inside the range, the same for the same seed", () => {
    const rng = createRng(4);
    for (let i = 0; i < 100; i += 1) {
      const delay = drawDelay(rng, range);
      expect(delay).toBeGreaterThanOrEqual(1000);
      expect(delay).toBeLessThan(3000);
    }
    expect(drawDelay(createRng(8), range)).toBe(drawDelay(createRng(8), range));
    expect(drawDelay(createRng(8), { min: 5, max: 5 })).toBe(5);
  });

  it("rejects a bad range", () => {
    expect(() => drawDelay(createRng(1), { min: -1, max: 2 })).toThrow("min");
    expect(() => drawDelay(createRng(1), { min: 3, max: 2 })).toThrow("min");
  });

  it("plans a whole match of waits and keeps neighbours apart", () => {
    const plan = planDelays(createRng(6), range, 40, 300);
    expect(plan).toHaveLength(40);
    expect(plan).toEqual(planDelays(createRng(6), range, 40, 300));
    const close = plan.filter((d, i) => i > 0 && Math.abs(d - (plan[i - 1] ?? 0)) < 300);
    expect(close.length).toBeLessThanOrEqual(1);
    expect(planDelays(createRng(1), range, 0)).toEqual([]);
    // With a gap larger than the range, it gives up after a few tries instead of looping.
    expect(planDelays(createRng(1), { min: 1, max: 2 }, 5, 100)).toHaveLength(5);
  });
});

describe("cue scheduler", () => {
  const make = (config?: Parameters<typeof createCueScheduler>[0]["config"]) => {
    const clock = createManualClock(0);
    const scheduler = createCueScheduler({
      rng: createRng(3),
      clock,
      delay: range,
      ...(config ? { config } : {}),
    });
    return { clock, scheduler };
  };

  it("arms with a seeded delay and shows the cue when the clock gets there", () => {
    const { clock, scheduler } = make();
    expect(scheduler.round().phase).toBe("idle");
    const delay = scheduler.arm();
    expect(delay).toBe(drawDelay(createRng(3), range));
    expect(scheduler.round().phase).toBe("waiting");
    expect(scheduler.poll()).toBe(false);
    clock.advance(delay - 1);
    expect(scheduler.poll()).toBe(false);
    clock.advance(1);
    expect(scheduler.poll()).toBe(true);
    expect(scheduler.poll()).toBe(false);
    expect(scheduler.round().phase).toBe("cued");
  });

  it("a press before the cue is a false start, after it a hit with the reaction time", () => {
    const first = make();
    const delay = first.scheduler.arm();
    first.clock.advance(delay / 2);
    expect(first.scheduler.press("p2").kind).toBe("false-start");
    expect(first.scheduler.round()).toMatchObject({ phase: "decided", winner: "p1" });

    const second = make();
    const wait = second.scheduler.arm();
    second.clock.advance(wait + 230);
    const result = second.scheduler.press("p1");
    expect(result.kind).toBe("hit");
    expect(result.round.reaction.p1).toBeCloseTo(230);
  });

  it("reset returns to idle; the config applies", () => {
    const { clock, scheduler } = make({ falseStart: { kind: "lockout", duration: 100 } });
    scheduler.arm();
    clock.advance(10);
    scheduler.press("p1");
    expect(scheduler.round().phase).toBe("waiting");
    scheduler.reset();
    expect(scheduler.round().phase).toBe("idle");
  });

  it("works on a step counter through tickClock", () => {
    let tick = 0;
    const scheduler = createCueScheduler({
      rng: createRng(2),
      clock: tickClock(() => tick),
      delay: { min: 60, max: 120 },
    });
    const delay = scheduler.arm();
    tick = Math.ceil(delay) + 12;
    const hit = scheduler.press("p2");
    expect(hit.kind).toBe("hit");
    expect(msToTicks(ticksToMs(12))).toBe(12);
  });
});

describe("rating", () => {
  it("rates and formats", () => {
    expect(rateReaction(150)).toBe("lightning");
    expect(rateReaction(250)).toBe("sharp");
    expect(rateReaction(350)).toBe("steady");
    expect(rateReaction(900)).toBe("slow");
    expect(formatReaction(243.4)).toBe("243 ms");
    expect(ticksToMs(30)).toBe(500);
    expect(msToTicks(500, 30)).toBe(15);
  });
});
