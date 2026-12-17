import { describe, expect, it } from "vitest";
import { degToRad } from "../../kits/aim/aim";
import { KICK_TEST_CONFIG } from "./fixtures";
import { PUTT_SHOT_CONFIG } from "./index";
import { aimFor, chargeAt, fingerAngle, pullShot } from "./shot";

describe("pull input", () => {
  it("flies opposite to the pull, with the pull length as power", () => {
    const shot = pullShot(PUTT_SHOT_CONFIG, { dx: -28, dy: 28 });
    expect(shot?.angle).toBeCloseTo(Math.PI / 4);
    expect(shot?.power).toBeCloseTo(Math.hypot(28, 28) / 56);
  });

  it("cancels a pull under 8 points", () => {
    expect(pullShot(PUTT_SHOT_CONFIG, { dx: -4, dy: 4 })).toBeNull();
    expect(pullShot(PUTT_SHOT_CONFIG, { dx: -8, dy: 0.01 })).not.toBeNull();
  });

  it("caps the power at 1 and clamps the angle to 10 to 80 degrees", () => {
    expect(pullShot(PUTT_SHOT_CONFIG, { dx: -300, dy: 300 })?.power).toBe(1);
    expect(pullShot(PUTT_SHOT_CONFIG, { dx: -40, dy: -1 })?.angle).toBeCloseTo(degToRad(10));
    expect(pullShot(PUTT_SHOT_CONFIG, { dx: -1, dy: 40 })?.angle).toBeCloseTo(degToRad(80));
    expect(pullShot(PUTT_SHOT_CONFIG, { dx: 40, dy: 40 })?.angle).toBeCloseTo(degToRad(80));
  });

  it("turns a shot back into the pull that makes it", () => {
    for (const angle of [degToRad(10), degToRad(37), degToRad(80)]) {
      for (const power of [0.15, 0.5, 1]) {
        const aim = aimFor(PUTT_SHOT_CONFIG, { angle, power });
        const shot = pullShot(PUTT_SHOT_CONFIG, aim);
        expect(shot?.angle).toBeCloseTo(angle);
        expect(shot?.power).toBeCloseTo(power);
      }
    }
  });
});

describe("angle-power input", () => {
  it("reads the angle from the finger and clamps it to 15 to 75 degrees", () => {
    expect(fingerAngle(KICK_TEST_CONFIG, { dx: 20, dy: -20 })).toBeCloseTo(Math.PI / 4);
    expect(fingerAngle(KICK_TEST_CONFIG, { dx: 40, dy: 1 })).toBeCloseTo(degToRad(15));
    expect(fingerAngle(KICK_TEST_CONFIG, { dx: 1, dy: -40 })).toBeCloseTo(degToRad(75));
  });

  it("uses 45 degrees before the finger has moved", () => {
    expect(fingerAngle(KICK_TEST_CONFIG, null)).toBeCloseTo(Math.PI / 4);
  });

  it("puts the finger on the guide ring for a wanted angle", () => {
    const aim = aimFor(KICK_TEST_CONFIG, { angle: degToRad(60), power: 0.5 });
    expect(Math.hypot(aim.dx, aim.dy)).toBeCloseTo(40);
    expect(fingerAngle(KICK_TEST_CONFIG, aim)).toBeCloseTo(degToRad(60));
  });
});

describe("charge meter", () => {
  it("ping-pongs from 0 to 1 and back every 1.1 s each way", () => {
    expect(chargeAt(0)).toBe(0);
    expect(chargeAt(33)).toBeCloseTo(0.5);
    expect(chargeAt(66)).toBe(1);
    expect(chargeAt(99)).toBeCloseTo(0.5);
    expect(chargeAt(132)).toBe(0);
    expect(chargeAt(132 + 33)).toBeCloseTo(0.5);
  });
});
