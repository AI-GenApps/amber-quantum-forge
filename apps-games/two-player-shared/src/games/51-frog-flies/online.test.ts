import { EDGE_Y } from "@web-games/two-player-core/games/51-frog-flies";
import { expect, test } from "vitest";
import { frameFor, meadowX, toPixels } from "./frame";

test("online frogs have room at both ends and slide to the drawn target", () => {
  for (const size of [
    { width: 320, height: 476 },
    { width: 844, height: 298 },
  ]) {
    const frame = frameFor(size, true);
    for (const y of Object.values(EDGE_Y)) {
      for (const x of [10, 50, 90]) {
        const point = toPixels(frame, { x, y });
        expect(meadowX(frame, point.x)).toBeCloseTo(x);
        expect(Math.min(point.y, size.height - point.y)).toBeGreaterThan(10 * frame.scale);
      }
    }
  }
});
