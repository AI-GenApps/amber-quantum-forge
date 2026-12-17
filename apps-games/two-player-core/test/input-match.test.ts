import { describe, expect, it } from "vitest";
import { mirrorPoint, toSeatPoint } from "../src/input";
import { MATCH_PHASES, otherSeat, SEATS } from "../src/match";

const size = { width: 400, height: 300 };

describe("input geometry", () => {
  it("mirrors a point through the centre of its region", () => {
    expect(mirrorPoint({ x: 100, y: 50 }, size)).toEqual({ x: 300, y: 250 });
    expect(mirrorPoint(mirrorPoint({ x: 12, y: 34 }, size), size)).toEqual({ x: 12, y: 34 });
  });

  it("leaves seat 1 upright and rotates seat 2", () => {
    const point = { x: 10, y: 20 };
    expect(toSeatPoint("p1", point, size)).toEqual(point);
    expect(toSeatPoint("p2", point, size)).toEqual({ x: 390, y: 280 });
  });
});

describe("match basics", () => {
  it("has two seats that are each other's opponent", () => {
    expect(SEATS).toEqual(["p1", "p2"]);
    expect(otherSeat("p1")).toBe("p2");
    expect(otherSeat("p2")).toBe("p1");
  });

  it("lists the phases in play order", () => {
    expect(MATCH_PHASES).toEqual(["setup", "countdown", "playing", "round-end", "match-end"]);
  });
});
