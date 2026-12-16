import type { Point } from "../../input/geometry";
import {
  BOARD_RADIUS,
  BULL_EDGE,
  BULL_POINTS,
  OUTER_BULL_EDGE,
  OUTER_BULL_POINTS,
  SECTOR_COUNT,
  SECTOR_ORDER,
  SIGHT_GAIN,
  SIGHT_MAX,
  SINGLE_INNER_EDGE,
  SINGLE_OUTER_EDGE,
  SWAY_FRESH,
  SWAY_TIRED,
  SWAY_X_STEPS,
  SWAY_Y_STEPS,
  TIRED_STEPS,
  TREBLE_EDGE,
} from "./constants";
import type { Segment } from "./types";

export const distanceOf = (point: Point): number => Math.hypot(point.x, point.y);

/** The sector number under a point: sector 0 is centred on the top and they run clockwise. */
export const sectorAt = (point: Point): number => {
  const turn = Math.atan2(point.x, -point.y);
  const wrapped = (turn + 2 * Math.PI) % (2 * Math.PI);
  const width = (2 * Math.PI) / SECTOR_COUNT;
  const slot = Math.floor((wrapped + width / 2) / width) % SECTOR_COUNT;
  return SECTOR_ORDER[slot] as number;
};

/** What a dart landing at `point` scores. */
export const segmentAt = (point: Point): Segment => {
  const dist = distanceOf(point);
  if (dist <= BULL_EDGE) return { ring: "bull", sector: null, multiplier: 1, value: BULL_POINTS };
  if (dist <= OUTER_BULL_EDGE) {
    return { ring: "outer-bull", sector: null, multiplier: 1, value: OUTER_BULL_POINTS };
  }
  if (dist > BOARD_RADIUS) return { ring: "miss", sector: null, multiplier: 0, value: 0 };
  const sector = sectorAt(point);
  if (dist <= SINGLE_INNER_EDGE || (dist > TREBLE_EDGE && dist <= SINGLE_OUTER_EDGE)) {
    return { ring: "single", sector, multiplier: 1, value: sector };
  }
  if (dist <= TREBLE_EDGE) return { ring: "treble", sector, multiplier: 3, value: sector * 3 };
  return { ring: "double", sector, multiplier: 2, value: sector * 2 };
};

/** The board point at the middle of a sector (by slot, 0 at the top) and a radius from the centre. */
export const pointOnSector = (slot: number, radius: number): Point => {
  const angle = (slot * 2 * Math.PI) / SECTOR_COUNT;
  return { x: radius * Math.sin(angle), y: -radius * Math.cos(angle) };
};

/** The sight point from the finger offset: 0.6 of the movement, kept within the sight radius. */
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

/** The hand sway at `age` steps into the dart: two slow sine waves with this dart's phases. */
export const swayAt = (phase: Point, age: number, held: number): Point => {
  const width = swayWidth(held);
  return {
    x: width * Math.sin((2 * Math.PI * age) / SWAY_X_STEPS + phase.x),
    y: width * Math.sin((2 * Math.PI * age) / SWAY_Y_STEPS + phase.y),
  };
};
