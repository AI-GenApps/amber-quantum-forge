import {
  createBattle,
  EMPTY_LOADOUT,
  ENEMY_SPEED,
  FIXED_ONE,
  levelOf,
} from "@web-games/crowd-cannon-core";
import { describe, expect, it } from "vitest";
import { pickFrame } from "../src/arena/art";
import { enemyPoint, gateOffsetAt, glimPoint, lerp, type Point } from "../src/arena/interpolate";
import { ResolutionGovernor } from "../src/arena/pixiArena";
import { damageStage } from "../src/arena/towerView";

const battle = () => createBattle(levelOf(1), EMPTY_LOADOUT, 7);

describe("interpolation", () => {
  it("lerp blends linearly", () => {
    expect(lerp(10, 20, 0)).toBe(10);
    expect(lerp(10, 20, 0.5)).toBe(15);
    expect(lerp(10, 20, 1)).toBe(20);
  });

  it("a glim is drawn at its previous place at alpha 0 and its current one at alpha 1", () => {
    const b = battle();
    b.gx = [100 * FIXED_ONE];
    b.gvx = [8 * FIXED_ONE];
    b.gy = [900 * FIXED_ONE];
    b.gpy = [930 * FIXED_ONE];
    const p: Point = { x: 0, y: 0 };
    glimPoint(b, 0, 1, p);
    expect([p.x, p.y]).toEqual([100, 900]);
    glimPoint(b, 0, 0, p);
    expect([p.x, p.y]).toEqual([92, 930]);
    glimPoint(b, 0, 0.5, p);
    expect([p.x, p.y]).toEqual([96, 915]);
  });

  it("an enemy walks one step per tick and a frozen one stands still", () => {
    const b = battle();
    b.ex = [300 * FIXED_ONE];
    b.evx = [0];
    b.ey = [400 * FIXED_ONE];
    b.et = [0];
    b.ef = [0];
    const speed = ENEMY_SPEED[0] as number;
    const p: Point = { x: 0, y: 0 };
    enemyPoint(b, 0, 0, p);
    expect(p.y).toBeCloseTo((400 * FIXED_ONE - speed) / FIXED_ONE, 6);
    b.ef = [30];
    enemyPoint(b, 0, 0, p);
    expect(p.y).toBeCloseTo(400, 6);
  });

  it("a moving gate follows the same triangle wave in both ends of its period", () => {
    expect(gateOffsetAt(0, 100, 0, 50)).toBe(0);
    const amp = 120;
    const values = Array.from({ length: 100 }, (_, t) => gateOffsetAt(amp, 100, 0, t));
    expect(Math.min(...values)).toBeGreaterThanOrEqual(-amp);
    expect(Math.max(...values)).toBeLessThanOrEqual(amp);
    // Periodic, and the phase shifts the wave in time.
    expect(gateOffsetAt(amp, 100, 0, 0)).toBe(gateOffsetAt(amp, 100, 0, 100));
    expect(gateOffsetAt(amp, 100, 25, 0)).toBe(gateOffsetAt(amp, 100, 0, 25));
  });
});

describe("art fallbacks", () => {
  it("uses the atlas frame when it exists and draws the code fallback when it does not", () => {
    const atlas = new Map([["glim", "ATLAS"]]) as unknown as ReadonlyMap<string, never>;
    const made: string[] = [];
    const make = (name: string): never => {
      made.push(name);
      return `DRAWN:${name}` as never;
    };
    expect(pickFrame(atlas, "glim", make)).toBe("ATLAS");
    expect(pickFrame(atlas, "tower-1", make)).toBe("DRAWN:tower-1");
    expect(made).toEqual(["tower-1"]);
  });
});

describe("tower damage states", () => {
  it("gets worse as the tower loses health", () => {
    expect([1, 0.8, 0.6, 0.4, 0.2, 0.01].map((hp) => damageStage(hp))).toEqual([0, 0, 1, 2, 3, 3]);
  });
});

describe("render resolution governor", () => {
  it("steps the resolution down when frames run slow and never below 1", () => {
    const governor = new ResolutionGovernor(2);
    const steps: number[] = [];
    for (let i = 0; i < 60 * 8; i += 1) {
      const next = governor.frame(30);
      if (next !== null) steps.push(next);
    }
    expect(steps).toEqual([1.5, 1.25, 1]);
    expect(governor.resolution).toBe(1);
  });

  it("keeps the resolution while frames are fast or paused", () => {
    const governor = new ResolutionGovernor(2);
    for (let i = 0; i < 300; i += 1) expect(governor.frame(16.7)).toBeNull();
    for (let i = 0; i < 300; i += 1) expect(governor.frame(100)).toBeNull();
    expect(governor.resolution).toBe(2);
  });

  it("starts at the device ratio when it is below the top step", () => {
    expect(new ResolutionGovernor(1).resolution).toBe(1);
    expect(new ResolutionGovernor(1.5).resolution).toBe(1.5);
  });
});
