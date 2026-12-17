import type { Seat } from "../../match/seats";
import {
  FLIPPER_LENGTH,
  FLIPPER_PIVOT_X,
  FLIPPER_PIVOT_Y,
  FLIPPER_REST_ANGLE,
  FLIPPER_SWING,
  TABLE_HEIGHT,
  TABLE_WIDTH,
} from "./constants";
import { toWorld } from "./frame";
import type { FlipSide } from "./types";

export interface Wall {
  readonly ax: number;
  readonly ay: number;
  readonly bx: number;
  readonly by: number;
}

/** Left half of the lower end, in the seat 1 frame: the side wall and the two guide slopes. */
const LEFT_LOWER: readonly Wall[] = [
  { ax: 0, ay: 150, bx: 10, by: 163 },
  { ax: 10, ay: 163, bx: FLIPPER_PIVOT_X, by: FLIPPER_PIVOT_Y },
];

const flipY = (wall: Wall): Wall => ({
  ax: wall.ax,
  ay: TABLE_HEIGHT - wall.ay,
  bx: wall.bx,
  by: TABLE_HEIGHT - wall.by,
});

const flipX = (wall: Wall): Wall => ({
  ax: TABLE_WIDTH - wall.ax,
  ay: wall.ay,
  bx: TABLE_WIDTH - wall.bx,
  by: wall.by,
});

const LEFT: readonly Wall[] = [
  { ax: 0, ay: TABLE_HEIGHT - 150, bx: 0, by: 150 },
  ...LEFT_LOWER,
  ...LEFT_LOWER.map(flipY),
];

/** Every fixed wall of the table: the curved sides, mirrored left to right. */
export const WALLS: readonly Wall[] = [...LEFT, ...LEFT.map(flipX)];

export interface FlipperSegment {
  readonly px: number;
  readonly py: number;
  readonly tx: number;
  readonly ty: number;
}

/** A flipper in its seat's own frame at `lift` (0 resting, 1 raised). */
export const ownFlipper = (side: FlipSide, lift: number): FlipperSegment => {
  const angle = FLIPPER_REST_ANGLE - FLIPPER_SWING * lift;
  const sign = side === "left" ? 1 : -1;
  const px = side === "left" ? FLIPPER_PIVOT_X : TABLE_WIDTH - FLIPPER_PIVOT_X;
  return {
    px,
    py: FLIPPER_PIVOT_Y,
    tx: px + sign * FLIPPER_LENGTH * Math.cos(angle),
    ty: FLIPPER_PIVOT_Y + FLIPPER_LENGTH * Math.sin(angle),
  };
};

/** The same flipper in the world frame. */
export const worldFlipper = (seat: Seat, side: FlipSide, lift: number): FlipperSegment => {
  const own = ownFlipper(side, lift);
  const pivot = toWorld(seat, { x: own.px, y: own.py });
  const tip = toWorld(seat, { x: own.tx, y: own.ty });
  return { px: pivot.x, py: pivot.y, tx: tip.x, ty: tip.y };
};
