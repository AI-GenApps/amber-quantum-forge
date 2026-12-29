import { expect, test } from "vitest";
import { bgLayout, centreOf, nearestSpot, type Spot, spotBox } from "./geometry";

for (const seat of ["p1", "p2"] as const) {
  test(`online ${seat} hits every point on the centred board`, () => {
    const spots: Spot[] = [...Array.from({ length: 24 }, (_, i) => i), "bar", "off"];
    for (const size of [
      { width: 844, height: 298 },
      { width: 390, height: 752 },
    ]) {
      const layout = bgLayout(size, true);
      expect(layout.boardW).toBeLessThanOrEqual(layout.boardH * 1.5);
      expect(layout.boardTop).toBe(size.height - layout.stripTop - layout.stripH);
      for (const spot of spots) {
        const at = centreOf(spotBox(layout, seat, spot));
        expect(nearestSpot(layout, seat, at, spots)).toBe(spot);
      }
    }
  });
}
