import { describe, expect, it } from "vitest";
import { findHolingShot, startState } from "../8-putt-shot/fixtures";
import { teeSpot } from "../8-putt-shot/flight";
import { gateX } from "../8-putt-shot/top-course";
import type { TopCourse } from "../8-putt-shot/types";
import defaultCore, {
  core,
  MINI_GOLF_CONFIG,
  MINI_GOLF_COURSES,
  meta,
  miniGolfCore,
} from "./index";

const inside = (p: { x: number; y: number }, margin = 5) =>
  p.x > margin && p.x < 100 - margin && p.y > margin && p.y < 160 - margin;

describe("mini golf: module", () => {
  it("exports its metadata and its core", () => {
    expect(meta).toEqual({
      id: 75,
      slug: "mini-golf",
      name: "Mini Golf",
      arch: "AS",
      minTouchPoints: 1,
      hasBot: true,
    });
    expect(core).toBe(miniGolfCore);
    expect(defaultCore).toBe(miniGolfCore);
    expect(core.id).toBe(`${meta.id}-${meta.slug}`);
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(core.bot).toBeDefined();
  });

  it("is the top-down, pull, hole-points configuration", () => {
    expect(MINI_GOLF_CONFIG).toMatchObject({
      plane: "top",
      input: "pull",
      scoring: "hole-points",
      matchHoles: 9,
      suddenDeath: 3,
      maxTries: 6,
      missStrokes: 7,
      earlyLead: 2,
      angleLimits: null,
    });
    expect(MINI_GOLF_CONFIG.physics).toEqual({
      maxSpeed: 120,
      friction: 28,
      restSpeed: 2,
      wallRestitution: 0.7,
      bumperRestitution: 0.9,
      sandFactor: 3,
      holeRadius: 3.6,
      holeSpeed: 70,
    });
  });
});

describe("mini golf: courses", () => {
  const courses = MINI_GOLF_COURSES as readonly TopCourse[];

  it("has twelve holes: nine for the match and three for sudden death", () => {
    expect(courses).toHaveLength(12);
    expect(MINI_GOLF_CONFIG.matchHoles + MINI_GOLF_CONFIG.suddenDeath).toBe(12);
    expect(new Set(courses.map((c) => c.name)).size).toBe(12);
  });

  it("is 100 wide and 160 high with the tee at the bottom and the hole near the top", () => {
    for (const course of courses) {
      expect([course.width, course.height]).toEqual([100, 160]);
      expect(inside(course.tee) && inside(course.hole)).toBe(true);
      expect(course.tee.y).toBeGreaterThan(120);
      expect(course.hole.y).toBeLessThan(40);
    }
  });

  it("keeps the tee and the hole clear of every bumper, wall and the sand", () => {
    for (const course of courses) {
      for (const spot of [course.tee, course.hole]) {
        for (const b of course.bumpers) {
          expect(Math.hypot(spot.x - b.x, spot.y - b.y)).toBeGreaterThan(b.r + 6);
        }
        for (const w of course.walls.slice(4)) {
          const near = Math.abs(spot.y - w.a.y) < 6 && spot.x >= w.a.x - 6 && spot.x <= w.b.x + 6;
          expect(near).toBe(false);
        }
      }
      expect(
        course.sand.every((s) => s.x >= 0 && s.x + s.w <= 100 && s.y >= 0 && s.y + s.h <= 160),
      ).toBe(true);
    }
  });

  it("brings in pieces gradually: the sliding gate only from hole 7", () => {
    expect(courses.slice(0, 6).every((c) => c.gate === null)).toBe(true);
    expect(courses[6]?.gate).not.toBeNull();
    expect(courses.filter((c) => c.gate !== null).length).toBeGreaterThanOrEqual(3);
    expect(courses.some((c) => c.bumpers.length > 0)).toBe(true);
    expect(courses.some((c) => c.sand.length > 0)).toBe(true);
    expect(courses.some((c) => c.walls.length > 4)).toBe(true);
  });

  it("slides every gate across the hole in 2.4 s", () => {
    for (const course of courses) {
      if (course.gate === null) continue;
      expect(course.gate.period).toBe(144);
      expect(gateX(course.gate, 0)).toBe(course.gate.minX);
      expect(gateX(course.gate, 72)).toBe(course.gate.maxX);
    }
  });

  it("can be holed in one stroke on the open holes", () => {
    for (const course of courses.slice(0, 3)) {
      expect(findHolingShot(MINI_GOLF_CONFIG, course, teeSpot(course))).not.toBeNull();
    }
  });

  it("starts the round on hole one with the same twelve holes for any seed", () => {
    const a = startState(MINI_GOLF_CONFIG, 1);
    const b = startState(MINI_GOLF_CONFIG, 77);
    expect(a.courses.map((c) => c.name)).toEqual(courses.map((c) => c.name));
    expect(b.courses.map((c) => c.name)).toEqual(courses.map((c) => c.name));
    expect(a.hole).toBe(0);
  });
});
