import { describe, expect, it } from "vitest";
import { driftWind, NO_WIND, readWind, rollWind, windForSeatFrame } from "./wind";

const { createRng } = await import("@web-games/kit");

describe("wind", () => {
  it("rolls within the maximum, both directions, deterministically", () => {
    const rng = createRng(5);
    const seen = new Set<number>();
    for (let i = 0; i < 200; i += 1) {
      const wind = rollWind(rng, { maxStrength: 30 });
      expect(Math.abs(wind.accel)).toBeLessThanOrEqual(30);
      seen.add(Math.sign(wind.accel));
    }
    expect(seen.has(-1) && seen.has(1)).toBe(true);
    expect(rollWind(createRng(9), { maxStrength: 30 })).toEqual(
      rollWind(createRng(9), { maxStrength: 30 }),
    );
  });

  it("drifts by a bounded amount and stays within the maximum", () => {
    const rng = createRng(2);
    let wind = { accel: 28 };
    for (let i = 0; i < 200; i += 1) {
      const next = driftWind(wind, rng, { maxStrength: 30, maxChange: 0.2 });
      expect(Math.abs(next.accel - wind.accel)).toBeLessThanOrEqual(6 + 1e-9);
      expect(Math.abs(next.accel)).toBeLessThanOrEqual(30);
      wind = next;
    }
    expect(driftWind({ accel: 0 }, createRng(1), { maxStrength: 0 })).toEqual(NO_WIND);
    expect(
      Math.abs(driftWind({ accel: 0 }, createRng(1), { maxStrength: 10 }).accel),
    ).toBeLessThanOrEqual(4);
  });

  it("rejects a negative maximum", () => {
    expect(() => rollWind(createRng(1), { maxStrength: -1 })).toThrow("maxStrength");
    expect(() => driftWind(NO_WIND, createRng(1), { maxStrength: -1 })).toThrow("maxStrength");
  });

  it("reads the wind for the gauge", () => {
    expect(readWind(NO_WIND, 30)).toEqual({ direction: 0, level: 0, bars: 0 });
    expect(readWind({ accel: -5 }, 30)).toMatchObject({ direction: -1, bars: 1 });
    expect(readWind({ accel: 15 }, 30)).toMatchObject({ direction: 1, bars: 2 });
    expect(readWind({ accel: 60 }, 30)).toMatchObject({ direction: 1, bars: 3, level: 1 });
    expect(readWind({ accel: 5 }, 0)).toEqual({ direction: 0, level: 0, bars: 0 });
  });

  it("mirrors for the top seat", () => {
    expect(windForSeatFrame({ accel: 7 }, "p1")).toEqual({ accel: 7 });
    expect(windForSeatFrame({ accel: 7 }, "p2")).toEqual({ accel: -7 });
  });
});
