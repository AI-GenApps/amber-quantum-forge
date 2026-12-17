import { describe, expect, it } from "vitest";
import {
  aimVelocity,
  angleLabel,
  angleToDirection,
  clamp,
  clampAim,
  DEFAULT_AIM_LIMITS,
  degToRad,
  directionToAngle,
  dragToAim,
  nudgeAim,
  powerLabel,
  radToDeg,
  snapTo,
} from "./aim";

const near = (a: number, b: number, digits = 6) => expect(a).toBeCloseTo(b, digits);

describe("aim maths", () => {
  it("converts degrees and radians both ways", () => {
    near(degToRad(180), Math.PI);
    near(radToDeg(Math.PI / 2), 90);
  });

  it("points straight up for a quarter turn and right for zero", () => {
    const up = angleToDirection(Math.PI / 2);
    near(up.x, 0);
    near(up.y, -1);
    const right = angleToDirection(0);
    near(right.x, 1);
    near(right.y, 0);
    near(directionToAngle({ x: 0, y: -3 }), Math.PI / 2);
  });

  it("clamps an aim into the limits", () => {
    expect(clampAim({ angle: 0, power: 2 })).toEqual({
      angle: DEFAULT_AIM_LIMITS.minAngle,
      power: 1,
    });
    expect(clampAim({ angle: 9, power: -1 }, { minAngle: 0.5, maxAngle: 1 })).toEqual({
      angle: 1,
      power: 0,
    });
    expect(clamp(5, 1, 3)).toBe(3);
  });

  it("scales the launch velocity by power and caps it at full power", () => {
    const v = aimVelocity({ angle: Math.PI / 2, power: 0.5 }, 200);
    near(v.x, 0);
    near(v.y, -100);
    expect(aimVelocity({ angle: 0, power: 3 }, 200).x).toBeCloseTo(200);
  });
});

describe("drag aiming", () => {
  const anchor = { x: 100, y: 100 };

  it("slingshot: pulling down and back shoots up and forward", () => {
    const aim = dragToAim(anchor, { x: 80, y: 140 }, { maxPull: 100 });
    expect(aim.armed).toBe(true);
    expect(aim.angle).toBeGreaterThan(0);
    expect(aim.angle).toBeLessThan(Math.PI / 2);
    near(aim.pull, Math.hypot(20, 40));
    near(aim.power, Math.hypot(20, 40) / 100);
  });

  it("slingshot: straight down pull is straight up", () => {
    const aim = dragToAim(anchor, { x: 100, y: 150 }, { maxPull: 50 });
    near(aim.angle, Math.PI / 2);
    near(aim.power, 1);
  });

  it("direct style shoots towards the pointer", () => {
    const aim = dragToAim(anchor, { x: 100, y: 40 }, { maxPull: 60, style: "direct" });
    near(aim.angle, Math.PI / 2);
    near(aim.power, 1);
  });

  it("caps power at 1 and clamps the angle", () => {
    const aim = dragToAim(anchor, { x: 100 - 500, y: 100 }, { maxPull: 100 });
    expect(aim.power).toBe(1);
    expect(aim.angle).toBe(DEFAULT_AIM_LIMITS.minAngle);
  });

  it("is not armed for a short drag or no drag", () => {
    const short = dragToAim(anchor, { x: 101, y: 102 }, { maxPull: 100, minPull: 10 });
    expect(short.armed).toBe(false);
    expect(short.power).toBe(0);
    const none = dragToAim(anchor, anchor, { maxPull: 100 });
    expect(none.armed).toBe(false);
    expect(none.angle).toBeCloseTo((DEFAULT_AIM_LIMITS.minAngle + DEFAULT_AIM_LIMITS.maxAngle) / 2);
  });

  it("rejects a non-positive maxPull", () => {
    expect(() => dragToAim(anchor, anchor, { maxPull: 0 })).toThrow("maxPull");
  });
});

describe("button aiming and read-outs", () => {
  it("nudges within limits", () => {
    const start = { angle: Math.PI / 2, power: 0.5 };
    const up = nudgeAim(start, { dAngle: 0.1, dPower: 0.2 });
    near(up.angle, Math.PI / 2 + 0.1);
    near(up.power, 0.7);
    expect(nudgeAim(start, { dPower: 5 }).power).toBe(1);
    expect(nudgeAim(start, {}).angle).toBe(start.angle);
  });

  it("snaps to an increment", () => {
    near(snapTo(0.37, 0.25), 0.25);
    near(snapTo(0.4, 0.25), 0.5);
    expect(() => snapTo(1, 0)).toThrow("increment");
  });

  it("formats angle and power", () => {
    expect(angleLabel(Math.PI / 4)).toBe("45°");
    expect(powerLabel(0.456)).toBe("46%");
    expect(powerLabel(9)).toBe("100%");
  });
});
