import { describe, expect, it } from "vitest";
import {
  type FlightOptions,
  launchProjectile,
  previewTrajectory,
  simulateFlight,
  solveLaunchAngle,
  stepProjectile,
} from "./trajectory";

const base: FlightOptions = {
  origin: { x: 50, y: 400 },
  aim: { angle: Math.PI / 4, power: 1 },
  maxSpeed: 300,
  physics: { gravity: 400, wind: 0 },
  dt: 1 / 120,
  maxSteps: 5000,
  bounds: { minX: 0, maxX: 2000, groundY: 400 },
};

describe("projectile stepping", () => {
  it("launches along the aim", () => {
    const p = launchProjectile({ x: 0, y: 0 }, { angle: 0, power: 0.5 }, 100);
    expect(p.vel.x).toBeCloseTo(50);
    expect(p.pos).toEqual({ x: 0, y: 0 });
  });

  it("applies gravity, wind and drag", () => {
    const start = { pos: { x: 0, y: 0 }, vel: { x: 10, y: 0 } };
    const next = stepProjectile(start, { gravity: 100, wind: 20, drag: 0.5 }, 0.1);
    expect(next.vel.x).toBeCloseTo(10 + (20 - 5) * 0.1);
    expect(next.vel.y).toBeCloseTo(10);
    expect(next.pos.y).toBeCloseTo(1);
    const still = stepProjectile(start, { gravity: 0, wind: 0 }, 0.1);
    expect(still.vel).toEqual(start.vel);
  });
});

describe("flight simulation", () => {
  it("lands on the ground line and matches the textbook range", () => {
    const flight = simulateFlight(base);
    expect(flight.end).toBe("ground");
    expect(flight.landing.y).toBe(400);
    // Range of a 45 degree shot: v^2 / g = 225 units (within the step error).
    expect(flight.landing.x - 50).toBeGreaterThan(215);
    expect(flight.landing.x - 50).toBeLessThan(235);
    expect(flight.points.at(-1)).toEqual(flight.landing);
  });

  it("is deterministic", () => {
    expect(simulateFlight(base)).toEqual(simulateFlight(base));
  });

  it("wind carries the shot further downwind and shorter upwind", () => {
    const calm = simulateFlight(base).landing.x;
    const tail = simulateFlight({ ...base, physics: { gravity: 400, wind: 80 } }).landing.x;
    const head = simulateFlight({ ...base, physics: { gravity: 400, wind: -80 } }).landing.x;
    expect(tail).toBeGreaterThan(calm);
    expect(head).toBeLessThan(calm);
  });

  it("ends when it leaves the sides", () => {
    const flight = simulateFlight({ ...base, bounds: { minX: 0, maxX: 100, groundY: 400 } });
    expect(flight.end).toBe("out");
    expect(flight.landing.x).toBeGreaterThan(100);
  });

  it("ends on a custom stop reason", () => {
    const flight = simulateFlight({
      ...base,
      stop: (pos) => (pos.x > 120 ? "wall" : null),
    });
    expect(flight.end).toBe("wall");
    expect(flight.landing.x).toBeGreaterThan(120);
  });

  it("gives up after maxSteps", () => {
    const flight = simulateFlight({ ...base, maxSteps: 3 });
    expect(flight.end).toBe("steps");
    expect(flight.steps).toBe(3);
    expect(flight.points).toHaveLength(4);
  });

  it("lands at once for a flat shot from the ground", () => {
    const flight = simulateFlight({
      ...base,
      aim: { angle: 0, power: 0 },
      origin: { x: 10, y: 399.9 },
    });
    expect(flight.end).toBe("ground");
    expect(flight.landing.y).toBe(400);
  });

  it("handles a step that does not change height", () => {
    const flight = simulateFlight({
      ...base,
      origin: { x: 10, y: 400 },
      aim: { angle: 0, power: 0 },
      physics: { gravity: 0, wind: 0 },
      maxSteps: 2,
    });
    expect(flight.end).toBe("steps");
  });

  it("rejects a bad time step", () => {
    expect(() => simulateFlight({ ...base, dt: 0 })).toThrow("dt");
  });
});

describe("trajectory preview", () => {
  it("thins the points and keeps the landing", () => {
    const all = simulateFlight(base).points;
    const dots = previewTrajectory({ ...base, every: 10 });
    expect(dots.length).toBeLessThan(all.length / 5);
    expect(dots.at(-1)).toEqual(all.at(-1));
    expect(dots[0]).toEqual(all[0]);
  });

  it("can reveal only the start of the arc", () => {
    expect(previewTrajectory({ ...base, maxDots: 4 })).toHaveLength(4);
    expect(previewTrajectory({ ...base, maxDots: -2 })).toHaveLength(0);
  });

  it("follows the same path as the real flight", () => {
    const flight = simulateFlight(base);
    for (const dot of previewTrajectory({ ...base, every: 1 })) {
      expect(flight.points).toContainEqual(dot);
    }
    expect(previewTrajectory({ ...base, every: 0.2 }).length).toBe(flight.points.length);
  });
});

describe("launch angle solver", () => {
  it("finds an angle that lands on the target in still air", () => {
    const target = { x: 230, y: 370 };
    const angle = solveLaunchAngle(target.x - base.origin.x, target.y - base.origin.y, 300, 400);
    expect(angle).not.toBeNull();
    const flight = simulateFlight({
      ...base,
      aim: { angle: angle ?? 0, power: 1 },
      bounds: { minX: 0, maxX: 2000, groundY: 10_000 },
      stop: (pos) => (pos.x >= target.x ? "reached" : null),
    });
    expect(flight.landing.y).toBeGreaterThan(target.y - 10);
    expect(flight.landing.y).toBeLessThan(target.y + 10);
  });

  it("offers a high and a low arc, and mirrors for targets on the left", () => {
    const low = solveLaunchAngle(200, 0, 300, 400);
    const high = solveLaunchAngle(200, 0, 300, 400, true);
    expect(low).not.toBeNull();
    expect(high).not.toBeNull();
    expect(high as number).toBeGreaterThan(low as number);
    const left = solveLaunchAngle(-200, 0, 300, 400);
    expect((left as number) + (low as number)).toBeCloseTo(Math.PI);
  });

  it("returns null when out of reach or when the inputs make no sense", () => {
    expect(solveLaunchAngle(5000, 0, 300, 400)).toBeNull();
    expect(solveLaunchAngle(100, 0, 0, 400)).toBeNull();
    expect(solveLaunchAngle(100, 0, 300, 0)).toBeNull();
    expect(solveLaunchAngle(0, 0, 300, 400)).toBeNull();
  });
});
