import { describe, expect, it } from "vitest";
import {
  clampStick,
  tankDuelCore as core,
  FIRE_DEFLECTION,
  HIT_POINTS,
  meta,
  ROCKS,
  TANK_RADIUS,
  TANK_SPEED,
} from "./index";
import { fresh, place, send, wait } from "./testkit";

describe("40 Tank Duel setup", () => {
  it("has the catalog metadata and a best-of-3 realtime core", () => {
    expect(core.id).toBe("40-tank-duel");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 2, maxRounds: 3 });
    expect(meta).toMatchObject({ id: 40, slug: "tank-duel", arch: "RP", hasBot: true });
    expect(meta.minTouchPoints).toBe(4);
  });

  it("starts seat 1 at the bottom facing up and seat 2 at the top facing down, 3 hit points each", () => {
    const state = fresh();
    expect(state.tanks.p1).toMatchObject({ x: 50, y: 140, hp: HIT_POINTS, turret: -Math.PI / 2 });
    expect(state.tanks.p2).toMatchObject({ x: 50, y: 20, hp: HIT_POINTS, turret: Math.PI / 2 });
    expect(state.oneStick).toBe(false);
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
    expect(core.score?.(state)).toEqual({ p1: 3, p2: 3 });
  });

  it("lays the four rocks out symmetrically by a half turn", () => {
    expect(ROCKS).toHaveLength(4);
    for (const rock of ROCKS) {
      expect(
        ROCKS.some((o) => o.x === 100 - rock.x && o.y === 160 - rock.y && o.r === rock.r),
      ).toBe(true);
    }
  });

  it("shows each seat its own tank at the bottom of its own frame, facing up", () => {
    const state = fresh();
    for (const seat of ["p1", "p2"] as const) {
      const view = core.view(state, seat);
      expect(view.you).toBe(seat);
      expect(view.own).toMatchObject({ x: 50, y: 140, hp: 3 });
      expect(view.rival).toMatchObject({ x: 50, y: 20 });
      expect(Math.cos(view.own.turret)).toBeCloseTo(0);
      expect(Math.sin(view.own.turret)).toBeCloseTo(-1);
    }
  });

  it("turns velocity and shells into the seat's frame and marks its own shells", () => {
    let state = place(fresh(), "p2", { x: 30, y: 50, vx: 5, vy: -3 });
    state = { ...state, shells: [{ x: 20, y: 30, vx: 10, vy: 40, owner: "p2", left: 90 }] };
    expect(core.view(state, "p2").own).toMatchObject({ x: 70, y: 110, vx: -5, vy: 3 });
    expect(core.view(state, "p2").shells[0]).toMatchObject({
      x: 80,
      y: 130,
      vx: -10,
      vy: -40,
      mine: true,
      left: 90,
    });
    expect(core.view(state, "p1").shells[0]?.mine).toBe(false);
  });

  it("honours the one-stick option", () => {
    expect(fresh(1, { oneStick: true }).oneStick).toBe(true);
    expect(core.view(fresh(1, { oneStick: true }), "p1").oneStick).toBe(true);
  });
});

describe("40 Tank Duel controls", () => {
  it("drives up the screen for seat 1 and toward the middle for seat 2", () => {
    const one = wait(send(fresh(), "p1", { type: "move", x: 0, y: -1 }), 30);
    expect(one.tanks.p1.y).toBeLessThan(140);
    const two = wait(send(fresh(), "p2", { type: "move", x: 0, y: -1 }), 30);
    expect(two.tanks.p2.y).toBeGreaterThan(20);
    const left = wait(send(fresh(), "p2", { type: "move", x: -1, y: 0 }), 10);
    expect(left.tanks.p2.x).toBeGreaterThan(50);
  });

  it("reaches full speed in about 0.15 s and faces the way it drives", () => {
    const state = wait(send(fresh(), "p1", { type: "move", x: 1, y: 0 }), 9);
    expect(Math.hypot(state.tanks.p1.vx, state.tanks.p1.vy)).toBeCloseTo(TANK_SPEED);
    expect(state.tanks.p1.hull).toBeCloseTo(0);
    expect(
      Math.hypot(wait(send(fresh(), "p1", { type: "move", x: 1, y: 0 }), 3).tanks.p1.vx, 0),
    ).toBeLessThan(TANK_SPEED);
  });

  it("clamps an over-long stick and stops on a release", () => {
    expect(clampStick(3, 4).x).toBeCloseTo(Math.SQRT1_2);
    expect(clampStick(0.3, 0.2)).toEqual({ x: 0.3, y: 0.2 });
    expect(clampStick(-4, 0)).toEqual({ x: -1, y: 0 });
    const moving = wait(send(fresh(), "p1", { type: "move", x: 5, y: 5 }), 30);
    expect(Math.hypot(moving.tanks.p1.vx, moving.tanks.p1.vy)).toBeLessThanOrEqual(
      TANK_SPEED + 1e-9,
    );
    const stopped = wait(send(moving, "p1", { type: "release", stick: "move" }), 30);
    expect(Math.hypot(stopped.tanks.p1.vx, stopped.tanks.p1.vy)).toBeLessThan(0.01);
  });

  it("keeps the tank out of the walls", () => {
    const state = wait(send(fresh(), "p1", { type: "move", x: 1, y: 0 }), 200);
    expect(state.tanks.p1.x).toBeCloseTo(100 - TANK_RADIUS);
    const top = wait(send(fresh(), "p1", { type: "move", x: 0, y: -1 }), 400);
    expect(top.tanks.p1.y).toBeGreaterThanOrEqual(TANK_RADIUS - 1e-9);
    const left = wait(
      send(place(fresh(), "p1", { x: 40, y: 100 }), "p1", { type: "move", x: -1, y: 0 }),
      200,
    );
    expect(left.tanks.p1.x).toBeCloseTo(TANK_RADIUS);
    const bottom = wait(send(fresh(), "p1", { type: "move", x: 0, y: 1 }), 100);
    expect(bottom.tanks.p1.y).toBeCloseTo(160 - TANK_RADIUS);
  });

  it("is blocked by the rocks and slides along them", () => {
    const start = place(fresh(), "p1", { x: 26, y: 140 });
    const state = wait(send(start, "p1", { type: "move", x: 0, y: -1 }), 60);
    const rock = ROCKS[0] as (typeof ROCKS)[number];
    expect(Math.hypot(state.tanks.p1.x - rock.x, state.tanks.p1.y - rock.y)).toBeGreaterThanOrEqual(
      rock.r + TANK_RADIUS - 1e-6,
    );
  });

  it("pushes tanks apart without damage when they ram each other", () => {
    let state = place(fresh(), "p1", { x: 50, y: 80 });
    state = place(state, "p2", { x: 50, y: 70 });
    state = wait(state, 3);
    expect(
      Math.hypot(state.tanks.p1.x - state.tanks.p2.x, state.tanks.p1.y - state.tanks.p2.y),
    ).toBeGreaterThanOrEqual(2 * TANK_RADIUS - 1e-6);
    expect(state.tanks.p1.hp).toBe(3);
    expect(state.tanks.p2.hp).toBe(3);
    const same = wait(place(place(fresh(), "p1", { x: 50, y: 80 }), "p2", { x: 50, y: 80 }), 2);
    expect(
      Math.hypot(same.tanks.p1.x - same.tanks.p2.x, same.tanks.p1.y - same.tanks.p2.y),
    ).toBeGreaterThanOrEqual(2 * TANK_RADIUS - 1e-6);
  });

  it("turns the barrel at most 240 degrees a second toward the aim stick, in the world frame", () => {
    const state = wait(send(fresh(), "p1", { type: "aim", x: 1, y: 0 }), 15);
    // From straight up to the right is 90 degrees: 22.5 steps at 4 degrees.
    expect(state.tanks.p1.turret).toBeCloseTo(-Math.PI / 2 + (15 * 4 * Math.PI) / 180);
    const done = wait(state, 20);
    expect(done.tanks.p1.turret).toBeCloseTo(0);
    const top = wait(send(fresh(), "p2", { type: "aim", x: 1, y: 0 }), 40);
    // Seat 2's own right is the world's left.
    expect(Math.cos(top.tanks.p2.turret)).toBeCloseTo(-1);
  });

  it("fires only while the aim stick is held past 35%, and a zero vector changes nothing", () => {
    let state = send(fresh(), "p1", { type: "aim", x: 0, y: -(FIRE_DEFLECTION - 0.05) });
    expect(state.tanks.p1.firing).toBe(false);
    state = send(state, "p1", { type: "aim", x: 0, y: -1 });
    expect(state.tanks.p1.firing).toBe(true);
    const aimed = state.tanks.p1.aimAngle;
    state = send(state, "p1", { type: "aim", x: 0, y: 0 });
    expect(state.tanks.p1.firing).toBe(false);
    expect(state.tanks.p1.aimAngle).toBe(aimed);
    state = send(send(state, "p1", { type: "aim", x: 1, y: 0 }), "p1", {
      type: "release",
      stick: "aim",
    });
    expect(state.tanks.p1.firing).toBe(false);
  });

  it("does not change the state it is given", () => {
    const state = fresh();
    const before = JSON.stringify(state);
    send(state, "p1", { type: "move", x: 1, y: 0 });
    wait(state, 20);
    expect(JSON.stringify(state)).toBe(before);
  });
});

describe("40 Tank Duel illegal inputs", () => {
  const state = fresh();
  it.each([
    ["not a number", { type: "move", x: Number.NaN, y: 0 }],
    ["infinite aim", { type: "aim", x: 0, y: Number.POSITIVE_INFINITY }],
    ["unknown stick", { type: "release", stick: "turbo" }],
    ["unknown type", { type: "boost" }],
    ["missing action", undefined],
  ])("refuses %s", (_name, action) => {
    expect(core.isLegal(state, "p1", action as never)).toBe(false);
    expect(() => send(state, "p1", action as never)).toThrow(/refuse/);
  });

  it("refuses an unknown seat and input after the round is decided", () => {
    expect(core.isLegal(state, "p3" as never, { type: "release", stick: "move" })).toBe(false);
    const over = { ...state, over: "p1" } as typeof state;
    expect(core.isLegal(over, "p1", { type: "move", x: 0, y: 1 })).toBe(false);
    expect(core.actor(over)).toBeNull();
  });

  it("refuses aim inputs in the one-stick fallback but takes the move stick", () => {
    const one = fresh(1, { oneStick: true });
    expect(core.isLegal(one, "p1", { type: "aim", x: 1, y: 0 })).toBe(false);
    expect(core.isLegal(one, "p1", { type: "release", stick: "aim" })).toBe(false);
    expect(core.isLegal(one, "p1", { type: "release", stick: "move" })).toBe(true);
    expect(core.isLegal(one, "p1", { type: "move", x: 1, y: 0 })).toBe(true);
    expect(core.isLegal(state, "p2", { type: "release", stick: "aim" })).toBe(true);
  });
});
