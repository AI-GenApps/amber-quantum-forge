import { describe, expect, it } from "vitest";
import { type AimInput, DEFAULT_AIM_LIMITS, degToRad } from "./aim";
import { bestShot, blurAim, DEFAULT_AIM_ERROR, shotCandidates } from "./bot";

const { createRng } = await import("@web-games/kit");

const grid = {
  minAngle: 0.2,
  maxAngle: 1.4,
  angleSteps: 13,
  minPower: 0.2,
  maxPower: 1,
  powerSteps: 5,
};

describe("aim bot helpers", () => {
  it("builds the candidate grid", () => {
    const shots = shotCandidates(grid);
    expect(shots).toHaveLength(65);
    expect(shots[0]).toEqual({ angle: 0.2, power: 0.2 });
    expect(shots.at(-1)).toEqual({ angle: 1.4, power: 1 });
    const single = shotCandidates({ ...grid, angleSteps: 1, powerSteps: 1 });
    expect(single[0]?.angle).toBeCloseTo(0.8);
    expect(single[0]?.power).toBeCloseTo(0.6);
    expect(() => shotCandidates({ ...grid, angleSteps: 0 })).toThrow("at least one");
  });

  it("picks the best shot and breaks ties by order", () => {
    const shots = shotCandidates(grid);
    const best = bestShot(
      shots,
      (aim: AimInput) => -Math.abs(aim.angle - 1) - Math.abs(aim.power - 0.6),
    );
    expect(best.aim.angle).toBeCloseTo(1);
    expect(best.aim.power).toBeCloseTo(0.6);
    expect(bestShot(shots, () => 1).aim).toBe(shots[0]);
    expect(() => bestShot([], () => 0)).toThrow("no candidate");
  });

  it("blurs more at easier levels and stays legal", () => {
    const planned = { angle: 1.0, power: 0.7 };
    const spread = (level: 1 | 2 | 3): number => {
      const rng = createRng(11);
      let total = 0;
      for (let i = 0; i < 400; i += 1) {
        const aim = blurAim(planned, level, rng);
        expect(aim.angle).toBeGreaterThanOrEqual(DEFAULT_AIM_LIMITS.minAngle);
        expect(aim.angle).toBeLessThanOrEqual(DEFAULT_AIM_LIMITS.maxAngle);
        expect(aim.power).toBeGreaterThanOrEqual(0);
        expect(aim.power).toBeLessThanOrEqual(1);
        total += Math.abs(aim.angle - planned.angle);
      }
      return total / 400;
    };
    expect(spread(1)).toBeGreaterThan(spread(2));
    expect(spread(2)).toBeGreaterThan(spread(3));
    expect(spread(1)).toBeLessThan(degToRad(DEFAULT_AIM_ERROR[1].angleDeg));
  });

  it("is deterministic for a seed and accepts a custom table", () => {
    const a = blurAim({ angle: 1, power: 0.5 }, 2, createRng(3));
    const b = blurAim({ angle: 1, power: 0.5 }, 2, createRng(3));
    expect(a).toEqual(b);
    const exact = blurAim({ angle: 1, power: 0.5 }, 1, createRng(3), {
      1: { angleDeg: 0, power: 0 },
      2: { angleDeg: 0, power: 0 },
      3: { angleDeg: 0, power: 0 },
    });
    expect(exact).toEqual({ angle: 1, power: 0.5 });
  });
});
