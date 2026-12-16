import type { Seat } from "@web-games/two-player-core";
import {
  BLADES_PER_LOG,
  FLIGHT_TICKS,
  type Flying,
  type KnifeView,
} from "@web-games/two-player-core/games/30-knife-toss";

/** The log as drawn in one seat's own frame: its centre and radius in pixels. */
export interface LogLayout {
  readonly cx: number;
  readonly cy: number;
  readonly radius: number;
  /** Tip of the seat's own next blade, waiting under the log. */
  readonly handY: number;
  /** Length of the blades drawn in the lanes (the seat's own and the rival's). */
  readonly bladeLength: number;
  /** Where the rival's blade starts its flight, at the top. */
  readonly rivalY: number;
  readonly dotsY: number;
  readonly width: number;
  readonly height: number;
}

export const logLayout = (size: { width: number; height: number }): LogLayout => {
  const radius = Math.max(36, Math.min(size.width * 0.25, (size.height - 190) / 2));
  const cy = 64 + radius;
  const handY = cy + radius + 24;
  const dotsY = size.height - 24;
  return {
    cx: size.width / 2,
    cy,
    radius,
    handY,
    bladeLength: Math.max(30, Math.min(70, dotsY - 16 - handY)),
    rivalY: 46,
    dotsY,
    width: size.width,
    height: size.height,
  };
};

/**
 * A world angle (degrees, counter-clockwise from "right") turned into the angle this seat sees.
 * Seat 1 sees the world as it is; seat 2's region is rotated, so its own edge is "down" too.
 */
export const seatAngle = (seat: Seat, world: number): number => {
  const turned = seat === "p1" ? world : world + 180;
  return ((turned % 360) + 360) % 360;
};

/** Where a blade stuck at log angle `onLog` sits, as the seat sees it. */
export const stuckPlace = (seat: Seat, logAngle: number, onLog: number): number =>
  seatAngle(seat, logAngle + onLog);

/** How far a thrown blade has flown, 0 at the throw and 1 at the log. */
export const flightProgress = (flying: Flying, tick: number): number =>
  Math.min(1, Math.max(0, 1 - (flying.lands - tick) / FLIGHT_TICKS));

export type DotState = "stuck" | "lost" | "flying" | "hand";

/** The seven dots of a log: green for stuck, dim for lost, a ring in the air, the seat colour in hand. */
export const dotStates = (view: KnifeView, seat: Seat): readonly DotState[] => {
  const flying = view.flying.filter((f) => f.seat === seat).length;
  const dots: DotState[] = [
    ...Array<DotState>(view.stuck[seat]).fill("stuck"),
    ...Array<DotState>(view.lost[seat]).fill("lost"),
    ...Array<DotState>(flying).fill("flying"),
    ...Array<DotState>(view.hand[seat]).fill("hand"),
  ];
  return dots.slice(0, BLADES_PER_LOG);
};

/** Points of a blade as (x, y) offsets in the log's centre frame for a pixel radius and seat angle. */
export const bladeAnchor = (
  layout: LogLayout,
  degrees: number,
  depth: number,
): { x: number; y: number } => {
  const radians = (degrees * Math.PI) / 180;
  const r = layout.radius * depth;
  return { x: layout.cx + r * Math.cos(radians), y: layout.cy - r * Math.sin(radians) };
};
