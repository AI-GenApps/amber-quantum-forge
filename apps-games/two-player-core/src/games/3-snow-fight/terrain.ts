import type { Rng } from "@web-games/kit";
import type { Point } from "../../input/geometry";
import type { Seat } from "../../match/seats";
import { otherSeat } from "../../match/seats";
import {
  ARENA_WIDTH,
  GROUND_Y,
  MOUND_CENTER_MAX,
  MOUND_CENTER_MIN,
  MOUND_HALF_WIDTH,
  MOUND_HEIGHT_MAX,
  MOUND_HEIGHT_MIN,
  OWN_X,
  PAD_JITTER,
  RIVAL_X,
} from "./constants";
import type { Frame, Mound, SnowState } from "./types";

export const rollMound = (rng: Rng): Mound => ({
  center: rng.float(MOUND_CENTER_MIN, MOUND_CENTER_MAX),
  height: rng.float(MOUND_HEIGHT_MIN, MOUND_HEIGHT_MAX),
  halfWidth: MOUND_HALF_WIDTH,
});

/** y of a thrower's base for the round: the snow level, raised or lowered by up to the jitter. */
export const rollPad = (rng: Rng): number => GROUND_Y + rng.float(-PAD_JITTER, PAD_JITTER);

export const mirrorX = (x: number): number => ARENA_WIDTH - x;
export const mirrorPoint = (point: Point): Point => ({ x: mirrorX(point.x), y: point.y });
export const xForSeat = (x: number, seat: Seat): number => (seat === "p1" ? x : mirrorX(x));
export const pointForSeat = (point: Point, seat: Seat): Point =>
  seat === "p1" ? point : mirrorPoint(point);

const mirrorMound = (mound: Mound): Mound => ({ ...mound, center: mirrorX(mound.center) });

/** The arena as `seat` throws in it: the mound mirrored for seat 2, and the throwers' ground swapped. */
export const frameFor = (state: Pick<SnowState, "mound" | "pads">, seat: Seat): Frame => ({
  mound: seat === "p1" ? state.mound : mirrorMound(state.mound),
  ownY: state.pads[seat],
  rivalY: state.pads[otherSeat(seat)],
  rivalX: RIVAL_X,
});

const smooth = (t: number): number => t * t * (3 - 2 * t);

/** Height of the snow mound above the level ground at x. */
export const moundHeight = (mound: Mound, x: number): number => {
  const offset = Math.abs(x - mound.center);
  if (offset >= mound.halfWidth) return 0;
  return mound.height * (0.5 + 0.5 * Math.cos((Math.PI * offset) / mound.halfWidth));
};

/** y (down) of the snow surface at x: the ground rolls from one thrower's level to the other's, plus the mound. */
export const surfaceY = (frame: Frame, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - OWN_X) / (RIVAL_X - OWN_X)));
  const base = frame.ownY + (frame.rivalY - frame.ownY) * smooth(t);
  return base - moundHeight(frame.mound, x);
};

export const ownBase = (frame: Frame): Point => ({ x: OWN_X, y: frame.ownY });
export const rivalBase = (frame: Frame): Point => ({ x: frame.rivalX, y: frame.rivalY });
