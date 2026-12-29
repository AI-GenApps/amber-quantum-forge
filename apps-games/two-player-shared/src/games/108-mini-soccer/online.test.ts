import {
  CENTER_X,
  PITCH_HEIGHT,
  POCKET_DEPTH,
} from "@web-games/two-player-core/games/108-mini-soccer";
import { expect, test } from "vitest";
import { frameFor, toPixel } from "./frame";

test("both online goals clear the clock and hint", () => {
  for (const size of [
    { width: 320, height: 476 },
    { width: 390, height: 572 },
    { width: 390, height: 752 },
  ]) {
    const frame = frameFor(size, true);
    expect(toPixel(frame, { x: CENTER_X, y: -POCKET_DEPTH }).y).toBeGreaterThan(47);
    expect(toPixel(frame, { x: CENTER_X, y: PITCH_HEIGHT + POCKET_DEPTH }).y).toBeLessThan(
      size.height - 47,
    );
  }
});
