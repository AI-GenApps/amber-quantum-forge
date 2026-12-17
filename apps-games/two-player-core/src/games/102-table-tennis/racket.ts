import type { Seat } from "../../match/seats";
import {
  BACK_ZONE,
  HOME_X,
  HOME_Y,
  NET_Y,
  RACKET_RADIUS,
  RACKET_SPEED,
  TABLE_LENGTH,
  TABLE_WIDTH,
} from "./constants";
import { clamp } from "./flight";
import { toWorld } from "./frame";
import type { Point, Racket } from "./types";

/** Where a racket may be, in the world frame: inside the sides, in its own half and back zone. */
export const clampRacket = (seat: Seat, point: Point): Point => {
  const x = clamp(point.x, 0, TABLE_WIDTH);
  return seat === "p1"
    ? { x, y: clamp(point.y, NET_Y + RACKET_RADIUS, TABLE_LENGTH + BACK_ZONE - RACKET_RADIUS) }
    : { x, y: clamp(point.y, RACKET_RADIUS - BACK_ZONE, NET_Y - RACKET_RADIUS) };
};

export const homeRacket = (seat: Seat): Racket => {
  const home = toWorld(seat, { x: HOME_X, y: HOME_Y });
  return { ...home, tx: home.x, ty: home.y, vx: 0, vy: 0, held: false };
};

const REACH = RACKET_SPEED / 60;

/** The racket one step on: toward the finger at no more than the speed cap, with the velocity it had. */
export const moveRacket = (racket: Racket): Racket => {
  const dx = racket.held ? racket.tx - racket.x : 0;
  const dy = racket.held ? racket.ty - racket.y : 0;
  const distance = Math.hypot(dx, dy);
  const scale = distance > REACH ? REACH / distance : 1;
  const stepX = dx * scale;
  const stepY = dy * scale;
  return {
    ...racket,
    x: racket.x + stepX,
    y: racket.y + stepY,
    vx: stepX * 60,
    vy: stepY * 60,
  };
};
