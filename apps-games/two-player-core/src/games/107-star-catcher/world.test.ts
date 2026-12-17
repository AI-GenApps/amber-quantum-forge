import { describe, expect, it } from "vitest";
import {
  COMET_ACCEL,
  COMET_RADIUS,
  COMET_SPEED,
  HEIGHT,
  HOLE_RADIUS,
  HOLE_SPEED,
  PULL,
  STAR_FROM_COMET,
  STAR_FROM_HOLE,
  STAR_FROM_LAST,
  WIDTH,
} from "./constants";
import { comet, hole, makeRng } from "./helpers.testkit";
import {
  distance,
  driftHole,
  FALLBACK_HOLES,
  flyComet,
  respawned,
  rollHoles,
  spawnPoint,
  worldStick,
} from "./world";

describe("107 star catcher: world", () => {
  it("turns the stick into the world frame, half a turn for the top seat", () => {
    expect(worldStick("p1", 0, 1)).toEqual({ x: 0, y: -1 });
    expect(worldStick("p1", 1, 0)).toEqual({ x: 1, y: 0 });
    const top = worldStick("p2", 0, 1);
    expect(top.x).toBeCloseTo(0, 12);
    expect(top.y).toBe(1);
    expect(worldStick("p2", 1, 0).x).toBe(-1);
  });

  it("clamps the stick's length to 1", () => {
    const stick = worldStick("p1", 3, 4);
    expect(Math.hypot(stick.x, stick.y)).toBeCloseTo(1, 12);
    expect(stick.x).toBeCloseTo(0.6, 12);
    const inside = worldStick("p1", 0.3, 0.4);
    expect(Math.hypot(inside.x, inside.y)).toBeCloseTo(0.5, 12);
  });

  it("starts at the seat's start point at rest", () => {
    expect(respawned("p1", 60)).toMatchObject({ x: 50, y: 130, vx: 0, vy: 0, stun: 0, immune: 60 });
    expect(respawned("p2", 0)).toMatchObject({ x: 50, y: 30 });
  });

  it("takes about 0.2 s to reach full speed and then holds it", () => {
    let now = comet({ stick: { x: 1, y: 0 } });
    now = flyComet(now, []);
    expect(now.vx).toBeCloseTo(COMET_ACCEL / 60, 9);
    for (let i = 0; i < 11; i += 1) now = flyComet(now, []);
    expect(now.vx).toBeCloseTo(COMET_SPEED, 9);
    expect(flyComet(now, []).vx).toBeCloseTo(COMET_SPEED, 9);
  });

  it("coasts to a stop when the stick lets go", () => {
    let now = comet({ vx: COMET_SPEED });
    for (let i = 0; i < 20; i += 1) now = flyComet(now, []);
    expect(now.vx).toBeCloseTo(0, 9);
  });

  it("bounces gently off the walls and stays inside", () => {
    const right = flyComet(comet({ x: WIDTH - COMET_RADIUS, vx: 40 }), []);
    expect(right.x).toBe(WIDTH - COMET_RADIUS);
    expect(right.vx).toBeLessThan(0);
    expect(Math.abs(right.vx)).toBeLessThan(40);
    const left = flyComet(comet({ x: COMET_RADIUS, vx: -40 }), []);
    expect(left.vx).toBeGreaterThan(0);
    const top = flyComet(comet({ y: COMET_RADIUS, vy: -40 }), []);
    expect(top.y).toBe(COMET_RADIUS);
    expect(top.vy).toBeGreaterThan(0);
    const bottom = flyComet(comet({ y: HEIGHT - COMET_RADIUS, vy: 40 }), []);
    expect(bottom.vy).toBeLessThan(0);
  });

  it("pulls a comet toward a hole inside 22 units and not outside", () => {
    const pulled = flyComet(comet({ x: 50, y: 80 }), [hole(60, 80)]);
    expect(pulled.vx).toBeCloseTo((PULL * 1) / 60, 9);
    const free = flyComet(comet({ x: 50, y: 80 }), [hole(80, 80)]);
    expect(free.vx).toBe(0);
    const onTop = flyComet(comet({ x: 50, y: 80 }), [hole(50, 80)]);
    expect(onTop.vx).toBe(0);
  });

  it("drifts a hole and turns it round at a wall without slowing it", () => {
    const drifting = driftHole(hole(50, 80, HOLE_SPEED, 0));
    expect(drifting.x).toBeCloseTo(50 + HOLE_SPEED / 60, 9);
    const wall = driftHole(hole(WIDTH - HOLE_RADIUS, 80, HOLE_SPEED, 5));
    expect(wall.vx).toBe(-HOLE_SPEED);
    expect(wall.vy).toBe(5);
    const floor = driftHole(hole(50, HEIGHT - HOLE_RADIUS, 3, HOLE_SPEED));
    expect(floor.vy).toBe(-HOLE_SPEED);
  });

  it("rolls two holes in the middle band moving at 12 units per second", () => {
    for (let seed = 1; seed <= 50; seed += 1) {
      const holes = rollHoles(makeRng(seed));
      expect(holes).toHaveLength(2);
      for (const h of holes) {
        expect(Math.hypot(h.vx, h.vy)).toBeCloseTo(HOLE_SPEED, 9);
        expect(h.y).toBeGreaterThanOrEqual(55);
        expect(h.y).toBeLessThanOrEqual(105);
      }
      expect(distance(holes[0] as never, holes[1] as never)).toBeGreaterThanOrEqual(24);
    }
    expect(rollHoles(makeRng(3))).toEqual(rollHoles(makeRng(3)));
  });

  it("falls back to fixed holes when the roll keeps overlapping", () => {
    const stuck = { float: () => 50 } as never;
    expect(rollHoles(stuck)).toBe(FALLBACK_HOLES);
  });

  it("spawns a star clear of the holes, the comets and the last star", () => {
    const holes = [hole(30, 80), hole(70, 80)];
    const comets = { p1: comet({ x: 50, y: 130 }), p2: comet({ x: 50, y: 30 }) };
    const last = { x: 50, y: 80 };
    for (let seed = 1; seed <= 60; seed += 1) {
      const point = spawnPoint(makeRng(seed), holes, comets, last);
      for (const h of holes) expect(distance(point, h)).toBeGreaterThanOrEqual(STAR_FROM_HOLE);
      expect(distance(point, comets.p1)).toBeGreaterThanOrEqual(STAR_FROM_COMET);
      expect(distance(point, comets.p2)).toBeGreaterThanOrEqual(STAR_FROM_COMET);
      expect(distance(point, last)).toBeGreaterThanOrEqual(STAR_FROM_LAST);
    }
  });

  it("ignores a stunned comet when it looks for room, and tries a grid when a roll finds none", () => {
    const holes = [hole(30, 80)];
    const out = { p1: comet({ x: 50, y: 80, stun: 5 }), p2: comet({ x: 0, y: 0, stun: 5 }) };
    const nowhere = { float: () => 50, next: () => 0.5 } as never;
    const point = spawnPoint(nowhere, holes, out, null);
    expect(distance(point, holes[0] as never)).toBeGreaterThanOrEqual(STAR_FROM_HOLE);
    const rolled = spawnPoint(makeRng(2), holes, out, null);
    expect(distance(rolled, { x: 50, y: 80 })).toBeGreaterThanOrEqual(0);
  });

  it("falls back to the middle when no spot has room", () => {
    const crowd = Array.from({ length: 12 }, (_, i) =>
      hole(8 + (i % 3) * 42, 10 + Math.floor(i / 3) * 46),
    );
    const nowhere = { float: () => 50 } as never;
    const dense = Array.from({ length: 40 }, (_, i) => hole((i % 5) * 25, Math.floor(i / 5) * 22));
    const point = spawnPoint(nowhere, [...crowd, ...dense], { p1: comet(), p2: comet() }, null);
    expect(point).toEqual({ x: WIDTH / 2, y: HEIGHT / 2 });
  });
});
