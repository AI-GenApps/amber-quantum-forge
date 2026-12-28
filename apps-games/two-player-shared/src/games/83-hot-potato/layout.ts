import type { Point, Seat, Size } from "@web-games/two-player-core";
import {
  FLIGHT_TICKS,
  type MeterView,
  type PotatoView,
} from "@web-games/two-player-core/games/83-hot-potato";

export interface BarBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface PotatoLayout {
  /** The throw bar, near the centre line (the top of the seat's region). */
  readonly bar: BarBox;
  /** Where the potato sits in this seat's own hands. */
  readonly hands: Point;
  /** Where the rival's potato peeks in at the top edge. */
  readonly far: Point;
  /** Where the catcher stands. */
  readonly catcher: Point;
}

export const potatoLayout = (size: Size): PotatoLayout => {
  const width = Math.min(300, size.width - 48);
  return {
    bar: { x: (size.width - width) / 2, y: 52, width, height: 30 },
    hands: { x: size.width / 2, y: Math.max(150, size.height - 168) },
    far: { x: size.width / 2, y: 112 },
    // Far enough from the edge that the hint never covers the catcher.
    catcher: { x: size.width / 2, y: size.height - 92 },
  };
};

/** The seat holding the potato when the fuse ended, or null while it is still burning. */
export const loserOf = (view: PotatoView): Seat | null =>
  view.exploded ? (view.holder ?? view.flight?.to ?? null) : null;

/**
 * The potato's centre in one seat's frame. Held by the seat: in its hands. Held by the rival: it
 * peeks in at the far edge. In flight it arcs between the two, 0 to 1 over the flight.
 */
export const potatoPoint = (
  layout: PotatoLayout,
  view: PotatoView,
  seat: Seat,
  still: boolean,
): { point: Point; size: number } => {
  const near = { point: layout.hands, size: 1 };
  const far = { point: layout.far, size: 0.55 };
  if (view.flight === null) return view.holder === seat || view.holder === null ? near : far;
  const t = 1 - view.flight.left / FLIGHT_TICKS;
  const toMe = view.flight.to === seat;
  const u = still ? (toMe ? 1 : 0) : toMe ? t : 1 - t;
  const arc = still ? 0 : Math.sin(Math.PI * t) * 54 * (seat === "p1" ? 1 : -1);
  return {
    point: {
      x: far.point.x + (near.point.x - far.point.x) * u + arc,
      y: far.point.y + (near.point.y - far.point.y) * u,
    },
    size: far.size + (near.size - far.size) * u,
  };
};

export interface DrawnMeter {
  /** Marker 0 to 1 along the bar as this seat sees it. */
  readonly pos: number;
  readonly zoneStart: number;
  readonly zoneWidth: number;
}

/** The holder's bar as this seat sees it; the rival's bar is mirrored, as it lies on the table. */
export const drawnMeter = (meter: MeterView, own: boolean): DrawnMeter =>
  own
    ? { pos: meter.pos, zoneStart: meter.zoneStart, zoneWidth: meter.zoneWidth }
    : {
        pos: 1 - meter.pos,
        zoneStart: 1 - meter.zoneStart - meter.zoneWidth,
        zoneWidth: meter.zoneWidth,
      };

/** A point on a circle, for the heat gauge arcs. */
export const arcPath = (cx: number, cy: number, r: number, from: number, to: number): string => {
  const at = (deg: number) => {
    const rad = (deg * Math.PI) / 180;
    return `${(cx + r * Math.cos(rad)).toFixed(2)} ${(cy + r * Math.sin(rad)).toFixed(2)}`;
  };
  return `M${at(from)} A${r} ${r} 0 0 1 ${at(to)}`;
};
