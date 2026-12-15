import { describe, expect, it } from "vitest";
import { findHolingShot, startState } from "../8-putt-shot/fixtures";
import { teeSpot } from "../8-putt-shot/flight";
import { groundAt } from "../8-putt-shot/side-course";
import defaultCore, {
  core,
  meta,
  POWER_KICK_CONFIG,
  POWER_KICK_COURSES,
  powerKickGolfCore,
} from "./index";

describe("power kick golf: module", () => {
  it("exports its metadata and its core", () => {
    expect(meta).toEqual({
      id: 100,
      slug: "power-kick-golf",
      name: "Power Kick Golf",
      arch: "AS",
      minTouchPoints: 1,
      hasBot: true,
    });
    expect(core).toBe(powerKickGolfCore);
    expect(defaultCore).toBe(powerKickGolfCore);
    expect(core.id).toBe(`${meta.id}-${meta.slug}`);
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(core.bot).toBeDefined();
  });

  it("is the side-on, angle-and-charge, kick-points configuration", () => {
    expect(POWER_KICK_CONFIG).toMatchObject({
      plane: "side",
      input: "angle-power",
      scoring: "kick-points",
      matchHoles: 5,
      suddenDeath: 1,
      maxTries: 3,
      angleLimits: { min: 15, max: 75 },
    });
    expect(POWER_KICK_CONFIG.physics).toMatchObject({
      maxSpeed: 85,
      gravity: 62,
      restitution: 0.55,
      friction: 12,
      cupReach: 4,
      cupSpeed: 45,
    });
  });
});

describe("power kick golf: courses", () => {
  it("has six holes: five for the match and one for sudden death", () => {
    expect(POWER_KICK_COURSES).toHaveLength(6);
    expect(POWER_KICK_COURSES.map((c) => c.name)).toEqual([
      "Flat Pitch",
      "Gentle Rise",
      "Sunken Lane",
      "Hilltop",
      "Half-Pipe",
      "Green Swell",
    ]);
  });

  it("is 160 wide and 80 high with every cup 40 to 100 units from the tee", () => {
    for (const course of POWER_KICK_COURSES) {
      expect([course.width, course.height]).toEqual([160, 80]);
      expect(course.cup - course.tee).toBeGreaterThanOrEqual(40);
      expect(course.cup - course.tee).toBeLessThanOrEqual(100);
      expect(course.heights.every((y) => y > 20 && y < 78)).toBe(true);
    }
  });

  it("keeps the ground flat round every cup so a ball can settle", () => {
    for (const course of POWER_KICK_COURSES) {
      for (const dx of [-6, -3, 3, 6]) {
        expect(groundAt(course, course.cup + dx)).toBeCloseTo(groundAt(course, course.cup), 1);
      }
    }
  });

  it("never reorders the holes with the seed", () => {
    expect(startState(POWER_KICK_CONFIG, 1).courses).toEqual(
      startState(POWER_KICK_CONFIG, 50).courses,
    );
  });

  it("can be holed in one kick on every hole", () => {
    for (const course of POWER_KICK_COURSES) {
      expect(findHolingShot(POWER_KICK_CONFIG, course, teeSpot(course))).not.toBeNull();
    }
  });
});
