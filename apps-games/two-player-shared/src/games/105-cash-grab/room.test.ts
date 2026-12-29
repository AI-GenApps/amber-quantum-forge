import { expect, it, vi } from "vitest";
import { frameFor, MOUTH_CENTRE, toPixel, toTable } from "./frame";
import { makeCashSink } from "./sink";

it.each([
  [320, 476],
  [390, 572],
  [390, 752],
  [844, 298],
])("maps both room safe edges at %ix%i", (width, height) => {
  const room = frameFor({ width, height }, true);
  expect(toPixel(room, { x: 180, y: 0 }).y).toBeGreaterThan(44);
  expect(toPixel(room, { x: 180, y: 640 }).y).toBeLessThan(height);
  const hit = toTable(room, toPixel(room, MOUTH_CENTRE));
  expect(hit.x).toBeCloseTo(MOUTH_CENTRE.x);
  expect(hit.y).toBeCloseTo(MOUTH_CENTRE.y);
});

it("ignores the far safe and maps local drags into the near safe", () => {
  const frame = frameFor({ width: 320, height: 476 }, true);
  const submit = vi.fn(() => true);
  const sink = makeCashSink(frame, submit, new Set(), undefined, true);
  sink.down(1, toPixel(frame, { x: 180, y: 30 }), 0);
  sink.move(1, toPixel(frame, MOUTH_CENTRE), 1);
  expect(submit).not.toHaveBeenCalled();
  sink.down(2, toPixel(frame, { x: 180, y: 350 }), 2);
  sink.move(2, toPixel(frame, MOUTH_CENTRE), 3);
  expect(submit).toHaveBeenLastCalledWith({
    type: "move",
    id: 2,
    x: expect.closeTo(180),
    y: expect.closeTo(610),
  });
});
