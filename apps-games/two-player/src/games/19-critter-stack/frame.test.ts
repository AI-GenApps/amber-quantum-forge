import { PLATFORM_TOP, type StackView } from "@web-games/two-player-core/games/19-critter-stack";
import { describe, expect, it } from "vitest";
import {
  BASE_TOP,
  BOTTOM_Y,
  frameFor,
  HEADROOM,
  neededTop,
  SLIDE_MAX,
  SLIDE_MIN,
  slideTarget,
  TOP_STEP,
} from "./frame";
import { makeStackSink } from "./sink";

const high = (top: number): Pick<StackView, "top" | "hover"> => ({ top, hover: null });

describe("stack camera", () => {
  it("keeps the base picture until the tower gets near the top, then zooms out in whole steps", () => {
    expect(neededTop(high(PLATFORM_TOP))).toBe(BASE_TOP);
    expect(neededTop(high(BASE_TOP + HEADROOM))).toBe(BASE_TOP);
    expect(neededTop(high(BASE_TOP + HEADROOM - 1))).toBe(BASE_TOP - TOP_STEP);
    expect(neededTop(high(BASE_TOP + HEADROOM - TOP_STEP - 1))).toBe(BASE_TOP - 2 * TOP_STEP);
  });

  it("fits the world width and anchors the fall line near the bottom of the picture", () => {
    const base = frameFor({ width: 390, height: 380 }, BASE_TOP);
    const tall = frameFor({ width: 390, height: 380 }, BASE_TOP - 3 * TOP_STEP);
    expect(base.scale).toBeGreaterThan(tall.scale);
    expect(base.y0 + base.height / base.scale).toBeCloseTo(BOTTOM_Y);
    expect(tall.y0 + tall.height / tall.scale).toBeCloseTo(BOTTOM_Y);
    expect(tall.y0).toBeLessThanOrEqual(BASE_TOP - 3 * TOP_STEP + 1e-6);
  });
});

describe("slide mapping and gestures", () => {
  it("maps the region width onto x 20 to 100", () => {
    expect(slideTarget(0, 400)).toBe(SLIDE_MIN);
    expect(slideTarget(200, 400)).toBe(60);
    expect(slideTarget(400, 400)).toBe(SLIDE_MAX);
    expect(slideTarget(-50, 400)).toBe(SLIDE_MIN);
    expect(slideTarget(900, 400)).toBe(SLIDE_MAX);
  });

  it("turns on a short still tap, slides on a drag, and ignores a slow press and a second finger", () => {
    const sent: unknown[] = [];
    const sink = makeStackSink(400, (action) => {
      sent.push(action);
      return true;
    });
    sink.down(1, { x: 50, y: 50 }, 0);
    sink.up(1, { x: 52, y: 51 }, 100);
    expect(sent).toEqual([{ type: "rotate" }]);

    sent.length = 0;
    sink.down(1, { x: 50, y: 50 }, 0);
    sink.down(2, { x: 300, y: 50 }, 0);
    sink.move(2, { x: 380, y: 50 }, 10);
    sink.move(1, { x: 200, y: 50 }, 20);
    sink.up(1, { x: 200, y: 50 }, 90);
    expect(sent).toEqual([{ type: "slide", x: 60 }]);

    sent.length = 0;
    sink.down(1, { x: 50, y: 50 }, 0);
    sink.up(1, { x: 50, y: 50 }, 600);
    sink.down(1, { x: 50, y: 50 }, 1000);
    sink.cancel(1);
    sink.up(1, { x: 50, y: 50 }, 1050);
    expect(sent).toEqual([]);
  });
});
