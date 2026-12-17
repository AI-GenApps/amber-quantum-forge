import type { Point } from "../../input/geometry";
import {
  RINGS,
  SIGHT_GAIN,
  SIGHT_MAX,
  SWAY_FRESH,
  SWAY_TIRED,
  SWAY_X_STEPS,
  SWAY_Y_STEPS,
  TIRED_STEPS,
  WIND_PUSH,
} from "./constants";

export const distanceOf = (point: Point): number => Math.hypot(point.x, point.y);

/** Ring points for a landing distance from the centre; 0 outside the face. */
export const ringPoints = (dist: number): number =>
  RINGS.find((ring) => dist <= ring.edge)?.points ?? 0;

/** The sight point from the finger offset: half the movement, kept within the sight radius. */
export const sightBase = (dx: number, dy: number): Point => {
  const x = dx * SIGHT_GAIN;
  const y = dy * SIGHT_GAIN;
  const length = Math.hypot(x, y);
  if (length <= SIGHT_MAX) return { x, y };
  const scale = SIGHT_MAX / length;
  return { x: x * scale, y: y * scale };
};

/** Half-width of the sway after `held` steps of holding: it grows from fresh to tired over 4 s. */
export const swayWidth = (held: number): number =>
  SWAY_FRESH + (SWAY_TIRED - SWAY_FRESH) * Math.min(1, Math.max(0, held) / TIRED_STEPS);

/** The hand sway at `age` steps into the turn: two slow sine waves with this arrow's phases. */
export const swayAt = (phase: Point, age: number, held: number): Point => {
  const width = swayWidth(held);
  return {
    x: width * Math.sin((2 * Math.PI * age) / SWAY_X_STEPS + phase.x),
    y: width * Math.sin((2 * Math.PI * age) / SWAY_Y_STEPS + phase.y),
  };
};

/** Where the arrow lands: the sight, pushed sideways by the wind. */
export const landingOf = (sight: Point, wind: number): Point => ({
  x: sight.x + wind * WIND_PUSH,
  y: sight.y,
});
