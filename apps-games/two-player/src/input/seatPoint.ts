import { type Point, type Seat, toSeatPoint } from "@web-games/two-player-core";

export interface ZoneBox {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/**
 * A pointer position on the screen as the seat sees it: relative to its region, then turned half
 * a turn for the top seat so "up" is always away from the player.
 */
export const seatPointFromClient = (
  seat: Seat,
  clientX: number,
  clientY: number,
  box: ZoneBox,
): Point =>
  toSeatPoint(
    seat,
    { x: clientX - box.left, y: clientY - box.top },
    { width: box.width, height: box.height },
  );
