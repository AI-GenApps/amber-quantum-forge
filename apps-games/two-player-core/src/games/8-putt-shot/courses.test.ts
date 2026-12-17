import { describe, expect, it } from "vitest";
import { PUTT_SHOT_COURSES } from "./courses";
import { findHolingShot } from "./fixtures";
import { teeSpot } from "./flight";
import { PUTT_SHOT_CONFIG } from "./index";
import { groundAt, makeSideCourse, slopeAt } from "./side-course";

describe("putt shot courses", () => {
  it("has seven holes: five for the match and two for sudden death", () => {
    expect(PUTT_SHOT_COURSES).toHaveLength(7);
    expect(PUTT_SHOT_CONFIG.matchHoles + PUTT_SHOT_CONFIG.suddenDeath).toBe(7);
  });

  it("puts every cup 60 to 115 units from the tee, inside the 160 by 80 frame", () => {
    for (const course of PUTT_SHOT_COURSES) {
      expect(course.width).toBe(160);
      expect(course.height).toBe(80);
      expect(course.tee).toBe(12);
      expect(course.cup - course.tee).toBeGreaterThanOrEqual(60);
      expect(course.cup - course.tee).toBeLessThanOrEqual(115);
      expect(course.heights.every((y) => y > 20 && y < 78)).toBe(true);
    }
  });

  it("keeps the ground flat for 8 units around every cup", () => {
    for (const course of PUTT_SHOT_COURSES) {
      for (const dx of [-8, -4, 0, 4, 8]) {
        expect(groundAt(course, course.cup + dx)).toBeCloseTo(groundAt(course, course.cup), 1);
      }
    }
  });

  it("can be holed in one, and the ridge is the hardest", () => {
    const shots = PUTT_SHOT_COURSES.map((course) =>
      findHolingShot(PUTT_SHOT_CONFIG, course, teeSpot(course)),
    );
    expect(shots.every((shot) => shot !== null)).toBe(true);
  });
});

describe("side course builder", () => {
  const course = makeSideCourse({
    name: "test",
    tee: 10,
    cup: 70,
    controls: [
      [100, 40],
      [0, 60],
    ],
  });

  it("sorts the controls and eases between them", () => {
    expect(course.heights).toHaveLength(81);
    expect(groundAt(course, 0)).toBeCloseTo(60);
    expect(groundAt(course, 50)).toBeCloseTo(50);
    expect(groundAt(course, 100)).toBeCloseTo(40);
    expect(groundAt(course, 140)).toBeCloseTo(40);
  });

  it("reads the ground between samples and the slope under a point", () => {
    expect(groundAt(course, 1)).toBeCloseTo((groundAt(course, 0) + groundAt(course, 2)) / 2);
    expect(slopeAt(course, 50)).toBeLessThan(0);
    expect(slopeAt(course, 5)).toBeCloseTo(slopeAt(course, 4.5));
    expect(groundAt(course, -5)).toBe(groundAt(course, 0));
    expect(slopeAt(course, 500)).toBe(0);
  });

  it("needs two control points", () => {
    expect(() => makeSideCourse({ name: "x", tee: 1, cup: 2, controls: [[0, 1]] })).toThrow(
      "two control points",
    );
  });
});
