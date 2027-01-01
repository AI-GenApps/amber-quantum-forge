import type { Point, Seat, Size } from "@web-games/two-player-core";
import {
  DAMPING,
  DECEL,
  DISC_R,
  EXTRA_FLICKS,
  FLICK_SPEED,
  type FlickView,
  MAX_PULL,
  PITCH_H,
  PITCH_W,
  REGULATION_FLICKS,
} from "@web-games/two-player-core/games/27-flick-soccer";
import { fill } from "../../i18n";
import { text } from "./messages";

/** Seat colours, the same coral and blue the shell uses. */
export const SEAT_COLOUR = { p1: "#ff6b57", p2: "#4f9dff" } as const;

/** The picture: the 100 by 180 pitch, a net pocket at each end and a margin on each side for the HUD. */
export const VB = { x: -34, y: -12, w: 168, h: 204 } as const;

/** A press grabs the nearest own disc within this many units (a thumb is wider than a disc). */
export const GRAB_RADIUS = DISC_R * 1.6;

/** The svg is drawn "meet" in the seat's region: one scale, centred. */
export interface Frame {
  readonly scale: number;
  readonly left: number;
  readonly top: number;
  /** Pixels of free space beside the pitch, each side. */
  readonly margin: number;
}

export const frameFor = ({ width, height }: Size): Frame => {
  const scale = Math.max(0.01, Math.min(width / VB.w, height / VB.h));
  return {
    scale,
    left: (width - VB.w * scale) / 2,
    top: (height - VB.h * scale) / 2,
    margin: Math.max(0, (width - PITCH_W * scale) / 2),
  };
};

/** A point of the seat's region (pixels) as a pitch point (units). */
export const pixelToPitch = (frame: Frame, point: Point): Point => ({
  x: (point.x - frame.left) / frame.scale + VB.x,
  y: (point.y - frame.top) / frame.scale + VB.y,
});

/** A pitch point (units) as a point of the seat's region (pixels). */
export const pitchToPixel = (frame: Frame, point: Point): Point => ({
  x: frame.left + (point.x - VB.x) * frame.scale,
  y: frame.top + (point.y - VB.y) * frame.scale,
});

/** Index of the nearest of `discs` within `GRAB_RADIUS` of `at`, or null. */
export const discAt = (discs: readonly Point[], at: Point): number | null => {
  let best: number | null = null;
  let bestDistance = GRAB_RADIUS;
  discs.forEach((disc, i) => {
    const distance = Math.hypot(disc.x - at.x, disc.y - at.y);
    if (distance <= bestDistance) {
      best = i;
      bestDistance = distance;
    }
  });
  return best;
};

/** The pull from a disc to the finger, in pitch units. */
export const pullBetween = (disc: Point, finger: Point): { dx: number; dy: number } => ({
  dx: finger.x - disc.x,
  dy: finger.y - disc.y,
});

/**
 * How far a piece launched at `speed` slides before it stops, with the core's damping `k` and
 * braking: v(t) = (v0 + c) e^(-k t) - c with c = DECEL / k, so it stops at T = ln(1 + v0 / c) / k
 * after v0 / k - c T units.
 */
export const slideLength = (speed: number): number => {
  if (speed <= 0) return 0;
  const k = DAMPING;
  const c = DECEL / k;
  return speed / k - c * (Math.log(1 + speed / c) / k);
};

/** The aim line: a quarter of the slide, from the disc along the launch direction. */
export const aimLine = (
  disc: Point,
  pull: { dx: number; dy: number },
): readonly [Point, Point] | null => {
  const length = Math.hypot(pull.dx, pull.dy);
  if (length === 0) return null;
  const power = Math.min(1, length / MAX_PULL);
  const reach = slideLength(FLICK_SPEED * power) * 0.25;
  return [
    { x: disc.x, y: disc.y },
    { x: disc.x - (pull.dx / length) * reach, y: disc.y - (pull.dy / length) * reach },
  ];
};

/** The power band colour step: 0 gentle, 1 firm, 2 full. */
export const powerStep = (power: number): 0 | 1 | 2 => (power < 0.4 ? 0 : power < 0.8 ? 1 : 2);

/** Flick counter text: "Flick n/12", or "Extra n/4" in the sudden-death flicks. */
export const flickLabel = (view: FlickView, seat: Seat): string => {
  const used = view.flicks[seat];
  const next = view.myTurn ? 1 : 0;
  if (used >= REGULATION_FLICKS) {
    return fill(text.extra, {
      n: Math.min(used - REGULATION_FLICKS + next, EXTRA_FLICKS),
      total: EXTRA_FLICKS,
    });
  }
  return fill(text.flick, {
    n: Math.min(used + next, REGULATION_FLICKS),
    total: REGULATION_FLICKS,
  });
};

const _PITCH = { width: PITCH_W, height: PITCH_H } as const;
