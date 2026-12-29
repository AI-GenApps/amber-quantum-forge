import { expect, test } from "vitest";
import { anchorAt, centreOf, flipAnchor, LIFT, nearBoard, wallBox, wallLayout } from "./layout";

for (const seat of ["p1", "p2"] as const) {
  test(`online ${seat} places walls beside the docked controls`, () => {
    const layout = wallLayout({ width: 844, height: 298 }, true);
    expect(layout.trayLeft).toBeGreaterThan(layout.left + layout.board);
    expect(layout.trayLeft + layout.trayWidth).toBeLessThan(layout.width);
    for (const at of [
      { row: 0, col: 0 },
      { row: 5, col: 5 },
    ]) {
      const shown = flipAnchor(seat, at);
      const centre = centreOf(wallBox(layout, "flat", shown));
      const finger = { x: centre.x, y: centre.y + LIFT };
      expect(nearBoard(layout, finger)).toBe(true);
      expect(flipAnchor(seat, anchorAt(layout, finger))).toEqual(at);
    }
  });
}
