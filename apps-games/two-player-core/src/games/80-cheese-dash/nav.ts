import { MOUSE_RADIUS, WALL_MARGIN, YARD_H, YARD_W } from "./constants";
import { pawStrip } from "./paws";
import type { Cheese, MouseView, PawView } from "./types";

/** A floor strip a paw will sweep, as a rectangle. */
export type Strip = ReturnType<typeof pawStrip>;

export const stripOf = (paw: PawView): Strip =>
  pawStrip({ id: paw.id, side: paw.side, y: paw.y, born: 0, hit: [] });

export const inStrip = (point: Cheese, strip: Strip): boolean =>
  point.x >= strip.x0 && point.x <= strip.x1 && point.y >= strip.y0 && point.y <= strip.y1;

const clampPoint = (point: Cheese): Cheese => ({
  x: Math.max(WALL_MARGIN, Math.min(YARD_W - WALL_MARGIN, point.x)),
  y: Math.max(WALL_MARGIN, Math.min(YARD_H - WALL_MARGIN, point.y)),
});

/** The nearest point just outside the strip, straight up or down, whichever has room. */
export const escapePoint = (mouse: MouseView, strip: Strip): Cheese => {
  const up = strip.y0 - MOUSE_RADIUS;
  const down = strip.y1 + MOUSE_RADIUS;
  const upFits = up >= WALL_MARGIN;
  const downFits = down <= YARD_H - WALL_MARGIN;
  const goUp = upFits && (!downFits || mouse.y - strip.y0 <= strip.y1 - mouse.y);
  return clampPoint({ x: mouse.x, y: goUp ? up : down });
};

const SAMPLES = 16;

/** Whether the straight run from `from` to `to` passes through the strip. */
export const crossesStrip = (from: Cheese, to: Cheese, strip: Strip): boolean => {
  for (let i = 1; i < SAMPLES; i += 1) {
    const t = i / SAMPLES;
    if (inStrip({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }, strip)) {
      return true;
    }
  }
  return false;
};

/** The corner of the strip that gives the shortest way round to the target. */
export const cornerAround = (from: Cheese, to: Cheese, strip: Strip): Cheese => {
  const m = MOUSE_RADIUS;
  const corners = [
    { x: strip.x0 - m, y: strip.y0 - m },
    { x: strip.x1 + m, y: strip.y0 - m },
    { x: strip.x0 - m, y: strip.y1 + m },
    { x: strip.x1 + m, y: strip.y1 + m },
  ].map(clampPoint);
  const length = (c: Cheese): number =>
    Math.hypot(c.x - from.x, c.y - from.y) + Math.hypot(to.x - c.x, to.y - c.y);
  return corners.reduce((best, c) => (length(c) < length(best) ? c : best));
};

/** Bearing in degrees (0 = +x, clockwise on screen) from a mouse to a point. */
export const bearingTo = (mouse: MouseView, to: Cheese): number =>
  (Math.atan2(to.y - mouse.y, to.x - mouse.x) * 180) / Math.PI;
