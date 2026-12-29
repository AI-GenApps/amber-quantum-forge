import { expect, it } from "vitest";
import { iceLayout, toPixel, visibleRows } from "./layout";

it.each([
  [320, 476],
  [390, 572],
  [390, 752],
  [844, 298],
])("fits every room row and stick at %ix%i", (width, height) => {
  const room = iceLayout({ width, height }, true);
  expect(visibleRows(room)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  expect(toPixel(room, { x: 0, y: 0 }).y).toBeGreaterThan(0);
  expect(room.bottom + 76).toBeLessThan(height);
});
