import { describe, expect, it } from "vitest";
import { MAX_FLIGHT_TICKS, STALL_TICKS } from "./constants";
import { cupSpot, simulateShot, startFlight, stepFlight, teeSpot } from "./flight";
import { PUTT_SHOT_CONFIG as config } from "./index";
import { groundAt, makeSideCourse } from "./side-course";
import type { Ball, FlightState, SideCourse } from "./types";

const flat = config.courses[0] as SideCourse;

/** A flight for a ball on the ground at `x`, rolling at `speed` (or any state `ball` overrides). */
const rolling = (
  course: SideCourse,
  x: number,
  speed: number,
  ball: Partial<Ball> = {},
): FlightState => ({
  ball: { x, y: groundAt(course, x) - 1.8, vx: speed, vy: 0, grounded: true, ...ball },
  ticks: 0,
  anchor: { x, y: 0 },
  lip: false,
  nudged: false,
});

/** Steps a flight to its end. */
const finish = (course: SideCourse, start: FlightState, tick = 0) => {
  let flight = start;
  for (let i = 0; i < 4000; i += 1) {
    const stepped = stepFlight(config, course, flight, tick + i);
    flight = stepped.flight;
    if (stepped.end !== null) return { flight, end: stepped.end };
  }
  throw new Error("the flight never ended");
};

describe("side plane flight", () => {
  it("lobs, bounces and rolls to rest", () => {
    const result = simulateShot(config, flat, teeSpot(flat), { angle: Math.PI / 4, power: 0.3 }, 0);
    expect(result.end).toBe("rest");
    expect(result.pos.x).toBeGreaterThan(25);
    expect(result.pos.y).toBeCloseTo(groundAt(flat, result.pos.x) - 1.8, 1);
    expect(result.ticks).toBeGreaterThan(60);
  });

  it("flies a full-power 45 degree lob about 128 units on flat ground", () => {
    const path: { x: number; y: number }[] = [];
    simulateShot(config, flat, teeSpot(flat), { angle: Math.PI / 4, power: 1 }, 0, path);
    const landing = path.findIndex((p, i) => i > 10 && p.y >= groundAt(flat, p.x) - 2.2);
    expect((path[landing]?.x ?? 0) - 12).toBeGreaterThan(120);
    expect((path[landing]?.x ?? 0) - 12).toBeLessThan(135);
  });

  it("drops a slow ball rolling over the cup", () => {
    const { end, flight } = finish(flat, rolling(flat, flat.cup - 20, 30));
    expect(end).toBe("holed");
    expect(flight.lip).toBe(false);
  });

  it("skips a fast ball over the cup and marks the lip-out", () => {
    const { end, flight } = finish(flat, rolling(flat, flat.cup - 20, 70));
    expect(end).not.toBe("holed");
    expect(flight.lip).toBe(true);
  });

  it("ends a ball that leaves the course", () => {
    const { end } = finish(flat, rolling(flat, 150, 70));
    expect(end).toBe("out");
    const left = finish(flat, rolling(flat, 3, -60));
    expect(left.end).toBe("out");
  });

  it("stops a ball at rest and keeps it still", () => {
    const { end, flight } = finish(flat, rolling(flat, 30, 10));
    expect(end).toBe("rest");
    expect(flight.ball.vx).toBe(0);
    expect(flight.ball.vy).toBe(0);
  });

  it("rolls down a slope and settles in the valley", () => {
    const valley = config.courses[3] as SideCourse;
    const { end, flight } = finish(valley, rolling(valley, 40, 0));
    expect(end).toBe("rest");
    expect(flight.ball.x).toBeGreaterThan(48);
    expect(flight.ball.x).toBeLessThan(56);
  });

  it("settles a ball resting on a slope too steep to hold it", () => {
    const hill = makeSideCourse({
      name: "slope",
      tee: 5,
      cup: 150,
      controls: [
        [0, 30],
        [60, 70],
        [160, 70],
      ],
    });
    const { end, flight } = finish(hill, rolling(hill, 20, 0));
    expect(end).toBe("rest");
    expect(flight.ball.x).toBeGreaterThan(60);
  });

  it("hops off a sharp corner instead of climbing it", () => {
    const wall = makeSideCourse({
      name: "wall",
      tee: 5,
      cup: 150,
      controls: [
        [0, 58],
        [50, 58],
        [50.2, 30],
        [160, 30],
      ],
    });
    const stepped = stepFlight(config, wall, rolling(wall, 49, 40), 0);
    const hopped = [stepped, stepFlight(config, wall, stepped.flight, 1)];
    expect(hopped.some((s) => !s.flight.ball.grounded)).toBe(true);
  });

  it("leaves the ground at the edge of a drop", () => {
    const drop = makeSideCourse({
      name: "drop",
      tee: 5,
      cup: 150,
      controls: [
        [0, 30],
        [60, 30],
        [62, 70],
        [160, 70],
      ],
    });
    let flight = rolling(drop, 50, 45);
    let airborne = false;
    for (let i = 0; i < 60 && !airborne; i += 1) {
      flight = stepFlight(config, drop, flight, i).flight;
      airborne = !flight.ball.grounded;
    }
    expect(airborne).toBe(true);
  });

  it("ends a flight that has run too long where the ball is", () => {
    const start = { ...rolling(flat, 30, 40), ticks: MAX_FLIGHT_TICKS - 1 };
    const stepped = stepFlight(config, flat, start, 0);
    expect(stepped.end).toBe("rest");
  });

  it("does not nudge a slow ball on the side plane", () => {
    const start = { ...rolling(flat, 30, 5), ticks: STALL_TICKS - 1, anchor: { x: 30, y: 56 } };
    const stepped = stepFlight(config, flat, start, 0);
    expect(stepped.flight.nudged).toBe(false);
    expect(stepped.flight.anchor.x).toBeCloseTo(stepped.flight.ball.x);
  });

  it("is the same step in a simulation and in a held flight", () => {
    const shot = { angle: 0.9, power: 0.45 };
    const direct = simulateShot(config, flat, teeSpot(flat), shot, 5);
    const end = finish(flat, startFlight(config, teeSpot(flat), shot), 5);
    expect(end.end).toBe(direct.end);
    expect(end.flight.ball.x).toBeCloseTo(direct.pos.x, 9);
    expect(end.flight.ticks).toBe(direct.ticks);
  });

  it("puts the cup spot on the ground at the cup", () => {
    expect(cupSpot(flat).x).toBe(flat.cup);
    expect(cupSpot(flat).y).toBeCloseTo(groundAt(flat, flat.cup) - 1.8);
  });
});
