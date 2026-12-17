import { describe, expect, it } from "vitest";
import {
  CENTRE_SPEED,
  DT,
  EDGE_SPEED,
  GRAVITY,
  JUMP_STEPS,
  NET_CLEAR,
  PLAYER_X,
  RACKET_REST,
  RACKET_RISE,
} from "./constants";
import {
  advanceBall,
  airFor,
  contactOffset,
  direction,
  hitVelocity,
  inSlab,
  netCrossing,
  netFault,
  racketY,
  restingBall,
  servedBall,
  travelsToward,
} from "./flight";

const ball = (x: number, y: number, vx = 0, vy = 0) => ({ x, y, vx, vy });

describe("24 court hop: flight", () => {
  it("raises the racket along a half sine over 0.7 s", () => {
    expect(racketY(0)).toBe(RACKET_REST);
    expect(racketY(JUMP_STEPS / 2)).toBeCloseTo(RACKET_REST + RACKET_RISE, 9);
    expect(racketY(JUMP_STEPS)).toBeCloseTo(RACKET_REST, 9);
    expect(racketY(10)).toBeGreaterThan(racketY(5));
  });

  it("finds the air time that reaches a height, clamped to the peak and the ground", () => {
    expect(airFor(RACKET_REST)).toBe(0);
    expect(airFor(2)).toBe(0);
    expect(airFor(RACKET_REST + RACKET_RISE)).toBe(JUMP_STEPS / 2);
    expect(airFor(400)).toBe(JUMP_STEPS / 2);
    expect(Math.abs(racketY(airFor(30)) - 30)).toBeLessThan(2.5);
  });

  it("moves the ball under gravity with no drag", () => {
    const next = advanceBall(ball(10, 40, 30, 0));
    expect(next.vx).toBe(30);
    expect(next.vy).toBeCloseTo(-GRAVITY * DT, 9);
    expect(next.x).toBeCloseTo(10 + 30 * DT, 9);
    expect(next.y).toBeLessThan(40);
  });

  it("bounces off the ground with restitution 0.8 and settles into a roll", () => {
    const hit = advanceBall(ball(10, 2.5, 0, -50));
    expect(hit.y).toBe(2.5);
    expect(hit.vy).toBeCloseTo((50 + GRAVITY * DT) * 0.8, 6);
    const rolling = advanceBall(ball(10, 2.5, 20, 0));
    expect(rolling.vy).toBe(0);
    expect(rolling.y).toBe(2.5);
  });

  it("returns a centre hit fast and flat, a rim hit slow and high", () => {
    const centre = hitVelocity(0, "p1", 1);
    expect(Math.hypot(centre.vx, centre.vy)).toBeCloseTo(CENTRE_SPEED, 6);
    expect((Math.atan2(centre.vy, centre.vx) * 180) / Math.PI).toBeCloseTo(6, 6);
    const edgeOfCentre = hitVelocity(0.35, "p1", 1);
    expect(Math.hypot(edgeOfCentre.vx, edgeOfCentre.vy)).toBeCloseTo(CENTRE_SPEED, 6);
    const rim = hitVelocity(-1, "p1", 1);
    expect(Math.hypot(rim.vx, rim.vy)).toBeCloseTo(EDGE_SPEED, 6);
    expect((Math.atan2(rim.vy, rim.vx) * 180) / Math.PI).toBeCloseTo(38, 6);
    const mid = hitVelocity(0.675, "p1", 1);
    expect(Math.hypot(mid.vx, mid.vy)).toBeCloseTo((CENTRE_SPEED + EDGE_SPEED) / 2, 6);
  });

  it("sends seat 2's return toward seat 1 and adds 4% per hit past the 8th", () => {
    expect(hitVelocity(0, "p2", 1).vx).toBeLessThan(0);
    expect(direction("p2")).toBe(-1);
    const ninth = hitVelocity(0, "p1", 9);
    expect(Math.hypot(ninth.vx, ninth.vy)).toBeCloseTo(CENTRE_SPEED * 1.04, 6);
    const eighth = hitVelocity(0, "p1", 8);
    expect(Math.hypot(eighth.vx, eighth.vy)).toBeCloseTo(CENTRE_SPEED, 6);
  });

  it("measures the contact offset between -1 and 1", () => {
    expect(contactOffset(10, 10)).toBe(0);
    expect(contactOffset(19, 10)).toBe(1);
    expect(contactOffset(100, 10)).toBe(1);
    expect(contactOffset(-100, 10)).toBe(-1);
  });

  it("tests the slab and the direction of travel", () => {
    const x = PLAYER_X.p1;
    expect(inSlab(ball(x + 7, 19), "p1", 10)).toBe(true);
    expect(inSlab(ball(x + 7.1, 10), "p1", 10)).toBe(false);
    expect(inSlab(ball(x, 19.1), "p1", 10)).toBe(false);
    expect(travelsToward(ball(50, 5, -3), "p1")).toBe(true);
    expect(travelsToward(ball(50, 5, 3), "p1")).toBe(false);
    expect(travelsToward(ball(50, 5, 3), "p2")).toBe(true);
    expect(travelsToward(ball(50, 5, 0), "p2")).toBe(false);
  });

  it("serves a lob that clears the net and rests at the server's racket", () => {
    expect(restingBall("p1").x).toBeGreaterThan(PLAYER_X.p1);
    expect(restingBall("p2").x).toBeLessThan(PLAYER_X.p2);
    for (const seat of ["p1", "p2"] as const) {
      let now = servedBall(seat);
      expect(Math.hypot(now.vx, now.vy)).toBeCloseTo(90, 6);
      let crossed: number | null = null;
      for (let i = 0; i < 200 && crossed === null; i += 1) {
        const next = advanceBall(now);
        crossed = netCrossing(now, next);
        now = next;
      }
      expect(crossed).not.toBeNull();
      expect(netFault(crossed as number)).toBe(false);
    }
  });

  it("finds the height at which a step crosses the net line", () => {
    expect(netCrossing(ball(70, 10), ball(75, 12))).toBeNull();
    expect(netCrossing(ball(79, 10), ball(81, 14))).toBeCloseTo(12, 9);
    expect(netCrossing(ball(81, 10), ball(79, 14))).toBeCloseTo(12, 9);
    expect(netFault(NET_CLEAR - 0.01)).toBe(true);
    expect(netFault(NET_CLEAR)).toBe(false);
  });
});
