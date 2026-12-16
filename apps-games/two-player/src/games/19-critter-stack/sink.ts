import type { GestureSink, Point } from "@web-games/two-player-core";
import type { StackAction } from "@web-games/two-player-core/games/19-critter-stack";
import { slideTarget } from "./frame";

/** A touch shorter than this and shorter than TAP_PX of travel turns the piece. */
export const TAP_MS = 180;
export const TAP_PX = 8;

/**
 * One finger drives the hovering piece: a drag slides it (the finger's x across the region maps to
 * the piece's x), a quick tap turns it by 45 degrees. A second finger is ignored.
 */
export const makeStackSink = (
  width: number,
  submit: (action: StackAction) => boolean,
): GestureSink => {
  let touch: { id: number; start: Point; at: number; dragging: boolean } | null = null;
  const slide = (point: Point): void => {
    submit({ type: "slide", x: slideTarget(point.x, width) });
  };
  return {
    down(id, point, time) {
      if (touch) return;
      touch = { id, start: point, at: time, dragging: false };
    },
    move(id, point) {
      if (!touch || touch.id !== id) return;
      if (
        !touch.dragging &&
        Math.hypot(point.x - touch.start.x, point.y - touch.start.y) > TAP_PX
      ) {
        touch.dragging = true;
      }
      if (touch.dragging) slide(point);
    },
    up(id, point, time) {
      if (!touch || touch.id !== id) return;
      const done = touch;
      touch = null;
      const travelled = Math.hypot(point.x - done.start.x, point.y - done.start.y);
      if (!done.dragging && travelled <= TAP_PX && time - done.at <= TAP_MS) {
        submit({ type: "rotate" });
      }
    },
    cancel(id) {
      if (touch?.id === id) touch = null;
    },
  };
};
