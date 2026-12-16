import { describe, expect, it } from "vitest";
import { clearLine, gateX, inSand, makeTopCourse, mirrorTop } from "./top-course";
import type { Gate } from "./types";

const gate: Gate = { y: 80, halfWidth: 14, thickness: 3, minX: 20, maxX: 80, period: 144 };
const course = makeTopCourse({
  name: "pieces",
  tee: { x: 20, y: 140 },
  hole: { x: 30, y: 20 },
  walls: [[0, 90, 60, 90]],
  bumpers: [[70, 60, 8]],
  sand: [[10, 100, 30, 10]],
  gate,
});

describe("top course builder", () => {
  it("adds a wall border and the listed pieces", () => {
    expect(course.walls).toHaveLength(5);
    expect(course.walls[4]).toEqual({ a: { x: 0, y: 90 }, b: { x: 60, y: 90 } });
    expect(course.bumpers).toEqual([{ x: 70, y: 60, r: 8 }]);
    expect(course.sand).toEqual([{ x: 10, y: 100, w: 30, h: 10 }]);
    expect(course.gate).toEqual(gate);
    expect([course.width, course.height]).toEqual([100, 160]);
  });

  it("has no gate, sand or bumpers by default", () => {
    const plain = makeTopCourse({ name: "p", tee: { x: 1, y: 1 }, hole: { x: 2, y: 2 } });
    expect(plain.walls).toHaveLength(4);
    expect(plain.gate).toBeNull();
    expect(plain.bumpers).toEqual([]);
    expect(plain.sand).toEqual([]);
  });

  it("mirrors left to right and mirroring twice gives the course back", () => {
    const mirror = mirrorTop(course);
    expect(mirror.tee).toEqual({ x: 80, y: 140 });
    expect(mirror.hole).toEqual({ x: 70, y: 20 });
    expect(mirror.bumpers[0]).toEqual({ x: 30, y: 60, r: 8 });
    expect(mirror.sand[0]).toEqual({ x: 60, y: 100, w: 30, h: 10 });
    expect(mirror.gate).toMatchObject({ minX: 20, maxX: 80 });
    expect(mirror.walls[4]).toEqual({ a: { x: 100, y: 90 }, b: { x: 40, y: 90 } });
    expect(mirrorTop(mirror)).toEqual(course);
    const noGate = makeTopCourse({ name: "n", tee: { x: 1, y: 1 }, hole: { x: 2, y: 2 } });
    expect(mirrorTop(noGate).gate).toBeNull();
  });
});

describe("gate", () => {
  it("slides left and right in a triangle wave, one cycle per period", () => {
    expect(gateX(gate, 0)).toBe(20);
    expect(gateX(gate, 72)).toBe(80);
    expect(gateX(gate, 36)).toBe(50);
    expect(gateX(gate, 144)).toBe(20);
    expect(gateX(gate, 144 + 108)).toBe(50);
  });
});

describe("sand and sight lines", () => {
  it("finds sand by position", () => {
    expect(inSand(course, 20, 105)).toBe(true);
    expect(inSand(course, 20, 95)).toBe(false);
    expect(inSand(course, 45, 105)).toBe(false);
  });

  it("sees the hole over open ground and not through a wall or a bumper", () => {
    expect(clearLine(course, { x: 30, y: 60 })).toBe(true);
    expect(clearLine(course, { x: 30, y: 120 })).toBe(false);
    expect(clearLine(mirrorTop(course), { x: 70, y: 60 })).toBe(true);
    expect(clearLine({ ...course, hole: { x: 70, y: 20 } }, { x: 70, y: 100 })).toBe(false);
  });
});
