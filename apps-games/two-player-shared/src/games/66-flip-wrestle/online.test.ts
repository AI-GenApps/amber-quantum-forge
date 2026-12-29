import { expect, test } from "vitest";
import { frameFor, toPixel } from "./frame";

test("online landscape centres the mat and keeps both heads visible at full hop", () => {
  const frame = frameFor({ width: 844, height: 298 }, true);
  expect(toPixel(frame, 60, 0).x).toBeCloseTo(422);
  for (const x of [0, 120]) {
    expect(toPixel(frame, x, 37 * 1.25 + 12).y).toBeGreaterThan(0);
  }
});
