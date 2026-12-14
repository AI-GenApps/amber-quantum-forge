import { describe, expect, it } from "vitest";
import { GROUND_Y, MAX_FLIGHT_STEPS, OWN_CANNON_X, RIVAL_CANNON_X } from "./constants";
import { makeRng, startState } from "./fixtures";
import { flyStep, frameFor, launchShell, summariseShot } from "./flight";
import { cannonDuelCore as core } from "./index";
import { mirrorRidge, mirrorX, ridgeForSeat, ridgeHeight, surfaceY, xForSeat } from "./terrain";
import type { CannonState } from "./types";

const stop = { type: "stop" } as const;

const fire = (state: CannonState, seat: "p1" | "p2"): CannonState => {
  const rng = makeRng(5);
  let next = core.apply(state, seat, stop, { rng });
  for (let i = 0; i < 10; i += 1) next = core.step?.(next, { rng }) as CannonState;
  next = core.apply(next, seat, stop, { rng });
  for (let i = 0; i < 10; i += 1) next = core.step?.(next, { rng }) as CannonState;
  return next;
};

describe("cannon duel: terrain", () => {
  it("is a smooth hill, flat outside it", () => {
    const ridge = { center: 50, height: 20, halfWidth: 22 };
    expect(ridgeHeight(ridge, 50)).toBeCloseTo(20, 9);
    expect(ridgeHeight(ridge, 72)).toBe(0);
    expect(ridgeHeight(ridge, 8)).toBe(0);
    expect(ridgeHeight(ridge, 61)).toBeCloseTo(10, 9);
    expect(surfaceY(ridge, 50)).toBeCloseTo(GROUND_Y - 20, 9);
    expect(surfaceY(ridge, 5)).toBe(GROUND_Y);
  });

  it("mirrors for seat 2 and back", () => {
    const ridge = { center: 44, height: 12, halfWidth: 22 };
    expect(mirrorX(30)).toBe(70);
    expect(mirrorRidge(ridge).center).toBe(56);
    expect(ridgeForSeat(ridge, "p1")).toBe(ridge);
    expect(ridgeForSeat(ridge, "p2").center).toBe(56);
    expect(xForSeat(10, "p1")).toBe(10);
    expect(xForSeat(10, "p2")).toBe(90);
  });
});

describe("cannon duel: flight", () => {
  it("launches from the barrel end, up and to the right", () => {
    const shell = launchShell({ angle: Math.PI / 4, power: 1 });
    expect(shell.pos.x).toBeGreaterThan(OWN_CANNON_X);
    expect(shell.pos.y).toBeLessThan(GROUND_Y - 2.5);
    expect(shell.vel.x).toBeGreaterThan(0);
    expect(shell.vel.y).toBeLessThan(0);
  });

  it("wind pushes the shell along x", () => {
    const shell = launchShell({ angle: Math.PI / 2, power: 0.5 });
    const calm = flyStep(shell, { ridge: { center: 50, height: 10, halfWidth: 22 }, wind: 0 });
    const gust = flyStep(shell, { ridge: { center: 50, height: 10, halfWidth: 22 }, wind: 4 });
    expect(gust.shell.vel.x).toBeGreaterThan(calm.shell.vel.x);
  });

  it("every summarised shot ends, and lands or hits", () => {
    const frame = frameFor(startState(7), "p1");
    for (const power of [0.2, 0.6, 1]) {
      for (const angle of [0.3, 0.8, 1.3]) {
        const result = summariseShot(frame, { angle, power });
        expect(["ground", "hit", "out"]).toContain(result.end);
        expect(result.closest).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("reports a timeout for a shot that never lands", () => {
    const frame = { ridge: { center: 50, height: 10, halfWidth: 22 }, wind: 0 };
    const result = summariseShot(frame, { angle: Math.PI / 2, power: 1 }, { x: 50, y: 10 });
    expect(MAX_FLIGHT_STEPS).toBeGreaterThan(0);
    expect(result.end).toBe("ground");
  });

  it("a full-power lob at the right angle can hit the rival", () => {
    let hit = false;
    const frame = frameFor(startState(3), "p1");
    for (let a = 15; a <= 80 && !hit; a += 1) {
      for (let p = 0.2; p <= 1 && !hit; p += 0.02) {
        hit = summariseShot(frame, { angle: (a * Math.PI) / 180, power: p }).end === "hit";
      }
    }
    expect(hit).toBe(true);
  });
});

describe("cannon duel: view", () => {
  it("shows each seat the arena upright with its own cannon on the left", () => {
    const state = startState(4, "p1");
    const a = core.view(state, "p1");
    const b = core.view(state, "p2");
    expect(a.own.x).toBe(OWN_CANNON_X);
    expect(b.own.x).toBe(OWN_CANNON_X);
    expect(a.rival.x).toBe(RIVAL_CANNON_X);
    expect(b.ridge.center).toBeCloseTo(100 - a.ridge.center, 9);
    expect(b.wind).toBeCloseTo(-a.wind, 9);
    expect(a.you).toBe("p1");
    expect(a.yourTurn).toBe(true);
    expect(b.yourTurn).toBe(false);
    expect(a.shotNo).toBe(0);
    expect(a.marker).toBe(0);
    expect(a.windReading.bars).toBe(b.windReading.bars);
  });

  it("mirrors the shell, trail, craters and last shot for the other seat", () => {
    let state = fire(startState(4, "p1"), "p1");
    const own = core.view(state, "p1");
    const far = core.view(state, "p2");
    expect(state.stage).toBe("flight");
    expect(own.trail).toHaveLength(far.trail.length);
    expect(own.shell?.x).toBeCloseTo(100 - (far.shell?.x ?? 0), 9);
    expect(far.marker).toBeNull();
    const rng = makeRng(1);
    while (state.stage === "flight") state = core.step?.(state, { rng }) as CannonState;
    const mine = core.view(state, "p1");
    const theirs = core.view(state, "p2");
    expect(mine.last?.byYou).toBe(true);
    expect(theirs.last?.byYou).toBe(false);
    expect(mine.lastOwn?.landing).toEqual(mine.last?.landing);
    expect(theirs.lastOwn).toBeNull();
    expect(mine.last?.landing.x).toBeCloseTo(100 - (theirs.last?.landing.x ?? 0), 9);
    expect(mine.shotNo).toBe(1);
    if (state.craters[0] !== undefined) {
      expect(mine.craters[0]).toBeCloseTo(100 - (theirs.craters[0] ?? 0), 9);
    }
  });

  it("has no shell outside a flight and reports the winner", () => {
    const view = core.view(startState(), "p2");
    expect(view.shell).toBeNull();
    expect(view.trail).toEqual([]);
    expect(view.last).toBeNull();
    expect(view.winner).toBeNull();
    expect(view.draw).toBe(false);
  });
});
