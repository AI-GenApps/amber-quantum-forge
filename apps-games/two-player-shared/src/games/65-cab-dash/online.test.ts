import { expect, test } from "vitest";
import { CAB_DEPTH, CAB_Y, CENTRE_X, HORIZON_Y, laneAt, toPixels } from "./road";

test("the online horizon and outer lanes fit landscape and tall portrait", () => {
  for (const size of [
    { width: 390, height: 752 },
    { width: 844, height: 298 },
  ]) {
    expect(toPixels({ x: CENTRE_X, y: HORIZON_Y }, size, true).y).toBeGreaterThan(50);
    for (const lane of [0, 2]) {
      const { x, y } = toPixels({ x: laneAt(lane, CAB_DEPTH), y: CAB_Y }, size, true);
      expect(Math.min(x, size.width - x)).toBeGreaterThan(36);
      expect(y).toBeLessThan(size.height - 40);
    }
  }
});
