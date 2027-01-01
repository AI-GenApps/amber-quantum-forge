import { rotateVec, uprightness } from "@city-drive/core";
import { describe, expect, it } from "vitest";
import { flatCar, headingOf, speedOf, turnBetween } from "./flat";

const FORWARD = { x: 0, y: 0, z: 1 };
const GRAVITY = 9.81;

const slipDeg = (state: {
  velocity: { x: number; z: number };
  rotation: { x: number; y: number; z: number; w: number };
}) => turnBetween(headingOf(state.velocity), headingOf(rotateVec(state.rotation, FORWARD)));

describe("acceleration and braking", () => {
  it("reaches 100 km/h in 2.6 to 3.2 s and 200 in 6.5 to 8.5 s", async () => {
    const a = await flatCar();
    const to100 = a.accelerate(100);
    const to200 = to100 + a.accelerate(200);
    expect(to100).toBeGreaterThan(2.6);
    expect(to100).toBeLessThan(3.2);
    expect(to200).toBeGreaterThan(6.5);
    expect(to200).toBeLessThan(8.5);
  });

  it("tops out between 215 and 230 km/h", async () => {
    const a = await flatCar();
    const speed = a.run(30, 1).speedKmh;
    expect(speed).toBeGreaterThan(215);
    expect(speed).toBeLessThan(230);
  });

  it.each([
    [100, 18, 28],
    [200, 75, 105],
  ])("stops from %i km/h in %i to %i m", async (kmh, least, most) => {
    const a = await flatCar();
    a.accelerate(kmh);
    const from = a.car.state().position.z;
    while (a.step(-1).speedKmh > 1);
    const metres = a.car.state().position.z - from;
    expect(metres).toBeGreaterThan(least);
    expect(metres).toBeLessThan(most);
  });
});

describe("cornering", () => {
  it("holds 1.9 to 2.4 g at 120 km/h on full lock without sliding", async () => {
    const a = await flatCar();
    a.accelerate(120);
    const hold = () => (a.car.state().speedKmh < 120 ? 1 : 0);
    for (let i = 0; i < 60; i++) a.step(hold(), 1);
    const before = a.car.state();
    for (let i = 0; i < 30; i++) a.step(hold(), 1);
    const after = a.car.state();
    const rate =
      (Math.abs(turnBetween(headingOf(before.velocity), headingOf(after.velocity))) * Math.PI) /
      180 /
      0.5;
    const g = (rate * speedOf(after.velocity)) / GRAVITY;
    expect(g).toBeGreaterThan(1.9);
    expect(g).toBeLessThan(2.4);
    expect(Math.abs(slipDeg(after))).toBeLessThan(6);
  });

  it("turns a radius of 11 to 16 m at 60 km/h", async () => {
    const a = await flatCar();
    a.accelerate(60);
    const hold = () => (a.car.state().speedKmh < 60 ? 1 : 0.1);
    for (let i = 0; i < 60; i++) a.step(hold(), 1);
    const before = a.car.state();
    for (let i = 0; i < 30; i++) a.step(hold(), 1);
    const after = a.car.state();
    const angle =
      (Math.abs(turnBetween(headingOf(before.velocity), headingOf(after.velocity))) * Math.PI) /
      180;
    const radius = (speedOf(after.velocity) * 0.5) / angle;
    expect(radius).toBeGreaterThan(11);
    expect(radius).toBeLessThan(16);
  });

  it("builds the steering up at speed, so a tap is a nudge and a hold is a full turn", async () => {
    const turned = async (seconds: number) => {
      const a = await flatCar();
      a.accelerate(160);
      a.run(seconds, 1, 1);
      return Math.abs(headingOf(a.run(0.5, 1).velocity));
    };
    const tap = await turned(0.1);
    expect(tap).toBeGreaterThan(0.2);
    expect(tap).toBeLessThan(1.5);
    expect(await turned(0.6)).toBeGreaterThan(8);
  });

  it("turns right when steered right", async () => {
    const a = await flatCar();
    a.accelerate(60);
    // Heading +z, the driver's right is -x.
    expect(a.run(0.5, 0.5, 1).position.x).toBeLessThan(-0.5);
  });

  it.each([1, -1])("stays upright on full lock at top speed (steer %i)", async (steer) => {
    const a = await flatCar();
    a.run(30, 1);
    for (let i = 0; i < 240; i++)
      expect(uprightness(a.step(1, steer).rotation)).toBeGreaterThan(0.9);
  });
});

describe("drift", () => {
  async function drift(direction: 1 | -1) {
    const a = await flatCar();
    a.accelerate(120);
    const entry = speedOf(a.car.state().velocity);
    const startHeading = headingOf(a.car.state().velocity);
    let peak = 0;
    let turned = 0;
    let previous = startHeading;
    for (let i = 0; i < 108; i++) {
      const s = a.step(1, direction, i < 24);
      peak = Math.max(peak, Math.abs(slipDeg(s)));
      turned += turnBetween(previous, headingOf(s.velocity));
      previous = headingOf(s.velocity);
    }
    return { a, peak, turned: Math.abs(turned), kept: speedOf(a.car.state().velocity) / entry };
  }

  it.each([1, -1] as const)("slides round with the speed kept (steer %i)", async (direction) => {
    const { peak, turned, kept } = await drift(direction);
    expect(peak).toBeGreaterThan(25);
    expect(peak).toBeLessThan(38);
    expect(kept).toBeGreaterThan(0.7);
    expect(turned).toBeGreaterThan(80);
    expect(turned).toBeLessThan(130);
  });

  it("straightens within 0.6 s of letting go of the steering", async () => {
    const { a } = await drift(1);
    expect(a.racer.drifting).toBe(true);
    const state = a.run(0.6, 1);
    expect(Math.abs(slipDeg(state))).toBeLessThan(5);
    a.run(0.4, 1);
    expect(a.racer.drifting).toBe(false);
  });

  it.each([
    ["held", 0],
    ["wiggled fast", 20],
    ["wiggled slowly", 60],
  ])("is no faster than plain gas on a straight with Drift %s", async (_, period) => {
    for (const kmh of [60, 150, 215]) {
      const run = async (drift: boolean) => {
        const a = await flatCar();
        a.accelerate(kmh);
        let top = 0;
        for (let i = 0; i < 360; i++) {
          const wiggle = period ? (i % period < period / 2 ? 0.5 : -0.5) : 0.3;
          const s = a.step(1, drift ? wiggle : 0, drift);
          top = Math.max(top, speedOf(s.velocity));
        }
        return { top, end: speedOf(a.car.state().velocity) };
      };
      const plain = await run(false);
      const drift = await run(true);
      expect(drift.top).toBeLessThanOrEqual(plain.top + 0.1);
      expect(drift.end).toBeLessThanOrEqual(plain.end + 0.1);
    }
  });

  it("slows the car when Drift is held on a straight without sliding", async () => {
    const plain = await flatCar();
    const held = await flatCar();
    plain.accelerate(150);
    held.accelerate(150);
    const lost = plain.run(3, 1).speedKmh - held.run(3, 1, 0, true).speedKmh;
    expect(lost).toBeGreaterThan(10);
  });

  it("pushes out of a drift that turned a corner, not out of a flick", async () => {
    const leave = async (seconds: number) => {
      const a = await flatCar();
      a.accelerate(120);
      a.run(seconds, 1, 1, true);
      for (let i = 0; i < 120 && a.racer.drifting; i++) a.step(1);
      return a;
    };
    expect((await leave(0.3)).racer.boost).toBe(0);
    const a = await leave(1.2);
    expect(a.racer.boost).toBeGreaterThan(0);
    const before = a.car.state().speedKmh;
    const pushed = a.run(0.6, 1).speedKmh - before;
    const b = await flatCar();
    b.accelerate(before);
    const plain = b.run(0.6, 1).speedKmh - before;
    expect(pushed).toBeGreaterThan(plain + 8);
    expect(pushed).toBeLessThan(plain + 18);
  });

  it("does not start below 43 km/h", async () => {
    const a = await flatCar();
    a.accelerate(35);
    a.run(0.2, 0, 1, true);
    expect(a.racer.drifting).toBe(false);
  });
});
