import { describe, expect, it } from "vitest";
import { makeRng } from "./helpers.testkit";
import {
  BASE_SPEED,
  distanceAtTick,
  FIRST_ZONE_AT,
  hitsZone,
  MAX_SPEED,
  OTHER_WALL_SECONDS,
  planZones,
  ROUND_CAP_TICKS,
  SAME_WALL_GAP,
  speedAtDistance,
  speedAtTick,
  ZONE_MAX,
  ZONE_MIN,
} from "./index";

describe("21 flip runner: speed", () => {
  it("starts at 240 pt/s, grows 6% every 10 s and caps at 480", () => {
    expect(speedAtTick(0)).toBe(BASE_SPEED);
    expect(speedAtTick(599)).toBe(BASE_SPEED);
    expect(speedAtTick(600)).toBeCloseTo(240 * 1.06);
    expect(speedAtTick(1200)).toBeCloseTo(240 * 1.06 ** 2);
    expect(speedAtTick(100_000)).toBe(MAX_SPEED);
    expect(speedAtTick(ROUND_CAP_TICKS)).toBeLessThan(MAX_SPEED);
  });

  it("adds up the distance and reads the speed back from it", () => {
    expect(distanceAtTick(0)).toBe(0);
    expect(distanceAtTick(60)).toBeCloseTo(240);
    expect(distanceAtTick(600)).toBeCloseTo(2400);
    expect(distanceAtTick(660)).toBeCloseTo(2400 + 254.4);
    expect(speedAtDistance(0)).toBe(BASE_SPEED);
    expect(speedAtDistance(2399)).toBe(BASE_SPEED);
    expect(speedAtDistance(2401)).toBeCloseTo(240 * 1.06);
    expect(speedAtDistance(1_000_000)).toBe(MAX_SPEED);
  });
});

describe("21 flip runner: zones", () => {
  it("makes the same list for the same seed and another for another seed", () => {
    expect(planZones(makeRng(3))).toEqual(planZones(makeRng(3)));
    expect(planZones(makeRng(3))).not.toEqual(planZones(makeRng(4)));
  });

  it("keeps every zone 90 to 200 pt long, numbered in order, none before 600 pt", () => {
    for (let seed = 1; seed <= 30; seed += 1) {
      const zones = planZones(makeRng(seed));
      expect(zones.length).toBeGreaterThan(20);
      expect(zones[0]?.start).toBeGreaterThanOrEqual(FIRST_ZONE_AT);
      zones.forEach((z, index) => {
        expect(z.id).toBe(index);
        expect(z.end - z.start).toBeGreaterThanOrEqual(ZONE_MIN);
        expect(z.end - z.start).toBeLessThanOrEqual(ZONE_MAX);
      });
    }
  });

  it("leaves 0.75 s of travel to the next zone on the other wall and 150 pt on the same wall", () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const zones = planZones(makeRng(seed));
      zones.slice(1).forEach((z, index) => {
        const before = zones[index];
        if (!before) return;
        const gap = z.start - before.end;
        if (z.wall === before.wall) expect(gap).toBeGreaterThanOrEqual(SAME_WALL_GAP);
        else {
          expect(gap).toBeGreaterThanOrEqual(OTHER_WALL_SECONDS * speedAtDistance(before.end));
        }
      });
    }
  });

  it("mixes both walls and both kinds, and covers the whole round", () => {
    const zones = planZones(makeRng(2));
    expect(new Set(zones.map((z) => z.wall)).size).toBe(2);
    expect(new Set(zones.map((z) => z.kind)).size).toBe(2);
    expect(zones.at(-1)?.end).toBeGreaterThan(distanceAtTick(ROUND_CAP_TICKS));
  });

  it("hits a runner whose 40 pt body overlaps a zone on its wall", () => {
    const zones = [{ id: 0, wall: 0 as const, kind: "gap" as const, start: 500, end: 600 }];
    expect(hitsZone(zones, 0, 459)).toBe(false);
    expect(hitsZone(zones, 0, 460)).toBe(false);
    expect(hitsZone(zones, 0, 461)).toBe(true);
    expect(hitsZone(zones, 0, 599)).toBe(true);
    expect(hitsZone(zones, 0, 600)).toBe(false);
    expect(hitsZone(zones, 1, 550)).toBe(false);
  });
});
