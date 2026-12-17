import { describe, expect, it } from "vitest";
import { MAX_FLIGHT_TICKS, STALL_TICKS } from "./constants";
import { GOLF_TEST_CONFIG as config } from "./fixtures";
import { simulateShot, stepFlight, teeSpot } from "./flight";
import { makeTopCourse } from "./top-course";
import type { FlightState, Gate, TopCourse } from "./types";

const ball = (x: number, y: number, vx: number, vy: number): FlightState => ({
  ball: { x, y, vx, vy, grounded: false },
  ticks: 0,
  anchor: { x, y },
  lip: false,
  nudged: false,
});

const finish = (course: TopCourse, start: FlightState, tick = 0, limit = 3000) => {
  let flight = start;
  for (let i = 0; i < limit; i += 1) {
    const stepped = stepFlight(config, course, flight, tick + i);
    flight = stepped.flight;
    if (stepped.end !== null) return { flight, end: stepped.end };
  }
  throw new Error("the roll never ended");
};

const open = makeTopCourse({ name: "open", tee: { x: 50, y: 140 }, hole: { x: 50, y: 30 } });
const gate: Gate = { y: 100, halfWidth: 14, thickness: 3, minX: 20, maxX: 80, period: 144 };

describe("top plane roll", () => {
  it("rolls to rest with the rolling deceleration of 28 units per second squared", () => {
    const { flight, end } = finish(open, ball(50, 150, 0, -40));
    expect(end).toBe("rest");
    // 40 u/s decelerating at 28 u/s^2 covers 40^2 / (2 * 28) = 28.6 units.
    expect(150 - flight.ball.y).toBeGreaterThan(26);
    expect(150 - flight.ball.y).toBeLessThan(30);
  });

  it("bounces off a border wall with restitution 0.7", () => {
    const course = open;
    let flight = ball(50, 10, 0, -60);
    let speedAfter = 0;
    for (let i = 0; i < 20; i += 1) {
      flight = stepFlight(config, course, flight, i).flight;
      if (flight.ball.vy > 0) {
        speedAfter = flight.ball.vy;
        break;
      }
    }
    expect(speedAfter).toBeGreaterThan(30);
    expect(speedAfter).toBeLessThan(45);
  });

  it("bounces off a bumper livelier than off a wall", () => {
    const course = makeTopCourse({
      name: "bumper",
      tee: { x: 50, y: 140 },
      hole: { x: 10, y: 20 },
      bumpers: [[50, 80, 8]],
    });
    let flight = ball(50, 100, 0, -60);
    for (let i = 0; i < 40 && flight.ball.vy <= 0; i += 1) {
      flight = stepFlight(config, course, flight, i).flight;
    }
    // About 52 units per second off the bumper, against about 41 off a wall from the same speed.
    expect(flight.ball.vy).toBeGreaterThan(48);
    expect(flight.ball.y).toBeGreaterThan(85);
  });

  it("slows three times as hard on sand", () => {
    const sandy = makeTopCourse({
      name: "sand",
      tee: { x: 50, y: 140 },
      hole: { x: 10, y: 20 },
      sand: [[0, 0, 100, 160]],
    });
    const grass = finish(open, ball(50, 150, 0, -40)).flight.ball.y;
    const sand = finish(sandy, ball(50, 150, 0, -40)).flight.ball.y;
    expect(150 - sand).toBeLessThan((150 - grass) / 2.5);
  });

  it("drops a ball that reaches the hole at 70 units per second or less", () => {
    const { end } = finish(open, ball(50, 80, 0, -60));
    expect(end).toBe("holed");
    expect(finish(open, ball(50, 50, 0, -70)).end).toBe("holed");
  });

  it("skips a faster ball over the hole and notes the lip-out", () => {
    let flight = ball(50, 80, 0, -110);
    for (let i = 0; i < 60 && flight.ball.y > 20; i += 1) {
      const stepped = stepFlight(config, open, flight, i);
      expect(stepped.end).toBeNull();
      flight = stepped.flight;
    }
    expect(flight.lip).toBe(true);
    expect(flight.ball.y).toBeLessThan(30);
  });

  it("misses a hole it passes beyond its radius", () => {
    const { end } = finish(open, ball(60, 80, 0, -60));
    expect(end).toBe("rest");
  });

  it("is stopped by the sliding gate and lets a ball through when the gate has moved", () => {
    const gated = makeTopCourse({
      name: "gate",
      tee: { x: 50, y: 140 },
      hole: { x: 50, y: 30 },
      gate,
    });
    // Started at step 45 the ball reaches the gate line at about step 72, when the gate is at
    // x = 80 (its bar spans 66 to 94), so a ball at x = 50 passes and drops in.
    expect(finish(gated, ball(50, 130, 0, -80), 45).end).toBe("holed");
    // Started at step 0 the gate is near x = 42 when the ball arrives and turns it back.
    const blocked = finish(gated, ball(50, 130, 0, -80), 0);
    expect(blocked.end).toBe("rest");
    expect(blocked.flight.ball.y).toBeGreaterThan(100);
  });

  it("pushes a ball that starts inside a wall out of it", () => {
    const walled = makeTopCourse({
      name: "wall",
      tee: { x: 50, y: 140 },
      hole: { x: 10, y: 20 },
      walls: [[0, 80, 100, 80]],
    });
    const { flight } = finish(walled, ball(50, 80, 20, 0));
    expect(Math.abs(flight.ball.y - 80)).toBeGreaterThan(1.7);
  });

  it("nudges a stuck ball 3 units toward the hole after 5 seconds and stops it", () => {
    const start: FlightState = {
      ...ball(50, 100, 0, -3),
      ticks: STALL_TICKS - 1,
      anchor: { x: 50, y: 100 },
    };
    const stepped = stepFlight(config, open, start, 0);
    expect(stepped.end).toBe("rest");
    expect(stepped.flight.nudged).toBe(true);
    expect(stepped.flight.ball.y).toBeCloseTo(100 - 3 - 0.05, 0);
    expect(stepped.flight.ball.vy).toBe(0);
  });

  it("does not nudge a ball that is making progress", () => {
    const start: FlightState = {
      ...ball(50, 140, 0, -100),
      ticks: STALL_TICKS - 1,
      anchor: { x: 50, y: 150 },
    };
    const stepped = stepFlight(config, open, start, 0);
    expect(stepped.flight.nudged).toBe(false);
    expect(stepped.flight.anchor.y).toBeLessThan(140);
    expect(stepped.end).toBeNull();
  });

  it("ends a roll that has run too long", () => {
    const start = {
      ...ball(50, 100, 0, -3),
      ticks: MAX_FLIGHT_TICKS - 1,
      anchor: { x: 50, y: 100 },
    };
    expect(stepFlight(config, open, start, 1).flight.ticks).toBe(MAX_FLIGHT_TICKS);
  });

  it("simulates a shot from the tee to the hole", () => {
    const result = simulateShot(config, open, teeSpot(open), { angle: Math.PI / 2, power: 0.8 }, 0);
    expect(result.end).toBe("holed");
    expect(result.pos).toEqual(open.hole);
    expect(result.nudged).toBe(false);
  });
});
