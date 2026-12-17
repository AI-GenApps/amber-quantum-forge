import type { Seat } from "../../match/seats";
import { MOUSE_RADIUS, RUN_SPEED, TURN_RATE, YARD_H, YARD_W } from "./constants";
import type { Mouse } from "./types";

export const normaliseDegrees = (deg: number): number => ((deg % 360) + 360) % 360;

/** Smallest signed turn from heading `from` to `to`, in degrees (-180 to 180]. */
export const angleDiff = (from: number, to: number): number => {
  const diff = normaliseDegrees(to - from);
  return diff > 180 ? diff - 360 : diff;
};

/** Where a mouse starts: p1 bottom-left, p2 top-right, both facing the middle of the yard. */
export const startMouse = (seat: Seat): Mouse => {
  const x = seat === "p1" ? 60 : YARD_W - 60;
  const y = seat === "p1" ? YARD_H - 60 : 60;
  const heading = normaliseDegrees((Math.atan2(YARD_H / 2 - y, YARD_W / 2 - x) * 180) / Math.PI);
  return { x, y, heading, dazed: 0, pressed: false };
};

const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));

/**
 * One step of one mouse. Dazed: frozen. Pressed: run straight on the heading (the walls stop each
 * axis separately, so it slides along them). Not pressed: turn clockwise on the spot.
 */
export const stepMouse = (mouse: Mouse): Mouse => {
  if (mouse.dazed > 0) return { ...mouse, dazed: mouse.dazed - 1 };
  if (!mouse.pressed) return { ...mouse, heading: normaliseDegrees(mouse.heading + TURN_RATE) };
  const rad = (mouse.heading * Math.PI) / 180;
  return {
    ...mouse,
    x: clamp(mouse.x + Math.cos(rad) * RUN_SPEED, MOUSE_RADIUS, YARD_W - MOUSE_RADIUS),
    y: clamp(mouse.y + Math.sin(rad) * RUN_SPEED, MOUSE_RADIUS, YARD_H - MOUSE_RADIUS),
  };
};
