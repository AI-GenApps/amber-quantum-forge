import { BENDS, TRACK_LENGTH } from "@web-games/two-player-core/games/17-track-racers";

/**
 * The loop as drawn: two straights and two half-circle bends, centred on (0, 0), y growing down.
 * The straights are drawn shorter than their 400 track units so the whole loop fits a seat half.
 */
const STRAIGHT_DRAW = 240;
const BEND_LENGTH = BENDS[0].end - BENDS[0].start;
/** Centre-line radius of a bend: half a circle of `BEND_LENGTH` units. */
export const BEND_RADIUS = BEND_LENGTH / Math.PI;
export const HALF_STRAIGHT = STRAIGHT_DRAW / 2;
export const ROAD_WIDTH = 76;
/** Lane offset used for drawing; wider than the 12 units of the rules so the cars do not overlap. */
export const LANE_DRAW = { p1: 20, p2: -20 } as const;

export interface CarPose {
  readonly x: number;
  readonly y: number;
  /** Heading in degrees, 0 is toward +x, clockwise on screen. */
  readonly heading: number;
}

const DEGREES = 180 / Math.PI;
const FIRST_STRAIGHT = BENDS[0].start;
const SECOND_STRAIGHT = BENDS[1].start - BENDS[0].end;

/** Where a car on the centre-line position `s` sits, `offset` to the outside of the loop. */
export const carPose = (s: number, offset: number): CarPose => {
  const p = s - Math.floor(s / TRACK_LENGTH) * TRACK_LENGTH;
  const r = BEND_RADIUS + offset;
  if (p < BENDS[0].start) {
    const x = -HALF_STRAIGHT + (p / FIRST_STRAIGHT) * STRAIGHT_DRAW;
    return { x, y: r, heading: 0 };
  }
  if (p < BENDS[0].end) {
    const theta = Math.PI / 2 - ((p - BENDS[0].start) / BEND_LENGTH) * Math.PI;
    return {
      x: HALF_STRAIGHT + r * Math.cos(theta),
      y: r * Math.sin(theta),
      heading: (theta - Math.PI / 2) * DEGREES,
    };
  }
  if (p < BENDS[1].start) {
    const x = HALF_STRAIGHT - ((p - BENDS[0].end) / SECOND_STRAIGHT) * STRAIGHT_DRAW;
    return { x, y: -r, heading: 180 };
  }
  const theta = -Math.PI / 2 - ((p - BENDS[1].start) / BEND_LENGTH) * Math.PI;
  return {
    x: -HALF_STRAIGHT + r * Math.cos(theta),
    y: r * Math.sin(theta),
    heading: (theta - Math.PI / 2) * DEGREES,
  };
};

/** The closed loop as an SVG path at centre-line radius `r` (a rounded track outline). */
export const loopPath = (r: number): string =>
  `M${-HALF_STRAIGHT} ${r}H${HALF_STRAIGHT}A${r} ${r} 0 0 0 ${HALF_STRAIGHT} ${-r}H${-HALF_STRAIGHT}A${r} ${r} 0 0 0 ${-HALF_STRAIGHT} ${r}Z`;

export interface TrackLayout {
  /** Pixels per drawing unit. */
  readonly scale: number;
  /** Where the drawing's origin sits in the seat region. */
  readonly cx: number;
  readonly cy: number;
  readonly width: number;
  readonly height: number;
}

const HALF_EXTENT_X = HALF_STRAIGHT + BEND_RADIUS + ROAD_WIDTH / 2 + 12;
const HALF_EXTENT_Y = BEND_RADIUS + ROAD_WIDTH / 2 + 12;
/** Pixels reserved below the loop for the speed and heat bars. */
const HUD_HEIGHT = 112;
/** Pixels reserved above the loop for the lap pills. */
const LAP_HEIGHT = 34;

/** Fits the loop into the region above the readouts, as large as it goes. */
export const trackLayout = (size: { width: number; height: number }): TrackLayout => {
  const room = Math.max(60, size.height - HUD_HEIGHT - LAP_HEIGHT);
  const scale = Math.min(size.width / (2 * HALF_EXTENT_X), room / (2 * HALF_EXTENT_Y));
  return {
    scale,
    cx: size.width / 2,
    cy: LAP_HEIGHT + room / 2 + 6,
    width: size.width,
    height: size.height,
  };
};
