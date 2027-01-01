import type { Point, Seat } from "@web-games/two-player-core";
import {
  type BikeView,
  CAP_STEPS,
  LIFT_ANGLE,
  LOOP_ANGLE,
  STEPS_PER_SECOND,
} from "@web-games/two-player-core/games/69-wheelie";
import { fill } from "../../i18n";
import { seatText } from "../../shell/messages/seats";
import { text as messageText } from "./messages";

/** The virtual canvas every scene is drawn on; the svg fits it into the seat's region. */
export const CANVAS = { width: 390, height: 380 } as const;
export const SEAT_COLOUR = { p1: "#FF6B57", p2: "#4F9DFF" } as const;
export const SEAT_SOFT = { p1: "#FFB3A6", p2: "#A9CFFF" } as const;
export const SCENE = {
  skyTop: "#7EC8F2",
  skyLow: "#CBEFFF",
  hillFar: "#9FD0B5",
  hillNear: "#7FBB98",
  road: "#59607A",
  roadEdge: "#FFD166",
  ground: "#1F2238",
  tyre: "#171A2E",
  metal: "#A9ABCB",
} as const;

/** Where the road's top edge and the rear wheel sit in the canvas. */
export const ROAD_Y = 176;
export const REAR_X = 118;
/** The bar gauge on the right: pitch degrees map to heights between these two. */
export const GAUGE = { x: 354, bottom: 160, top: 40, maxDeg: 85 } as const;
export const gaugeY = (deg: number): number =>
  GAUGE.bottom -
  (Math.max(0, Math.min(GAUGE.maxDeg, deg)) / GAUGE.maxDeg) * (GAUGE.bottom - GAUGE.top);

export const BUTTON = {
  brake: { x: 82, y: 308 },
  throttle: { x: 308, y: 308 },
  radius: 54,
} as const;

export type Pedal = "brake" | "throttle";

/**
 * Which pedal a finger at `point` (in the seat's own frame, in pixels) is on: the lower half of the
 * region, the left 40 % for the brake and the right 40 % for the throttle. These touch zones are
 * larger than the drawn pads so a thumb never misses.
 */
export const pedalAt = (point: Point, size: { width: number; height: number }): Pedal | null => {
  if (point.y < size.height * 0.5) return null;
  if (point.x < size.width * 0.4) return "brake";
  if (point.x > size.width * 0.6) return "throttle";
  return null;
};

const secondsOf = (steps: number): number => steps / STEPS_PER_SECOND;
export const clock = (steps: number): string => `${secondsOf(steps).toFixed(1)}s`;
export const capShare = (steps: number): number => Math.min(1, steps / CAP_STEPS);

export interface Label {
  readonly text: string;
  readonly tone: "idle" | "go" | "won" | "lost" | "draw";
}

/** The line under the time: what the bike is doing and what to do next. */
export const labelFor = (bike: BikeView, isBot: boolean, leadInLeft: number): Label => {
  switch (bike.phase) {
    case "flat":
      return isBot
        ? { text: messageText.botLifting, tone: "idle" }
        : {
            text: fill(messageText.hold, { seconds: Math.ceil(secondsOf(leadInLeft)) }),
            tone: "go",
          };
    case "up":
      return isBot
        ? { text: messageText.botBalancing, tone: "idle" }
        : { text: messageText.holdUp, tone: "go" };
    case "landed":
      return { text: fill(messageText.wheelDown, { time: clock(bike.time) }), tone: "lost" };
    case "over":
      return { text: fill(messageText.looped, { time: clock(bike.time) }), tone: "lost" };
    case "capped":
      return { text: fill(messageText.full, { time: clock(bike.time) }), tone: "won" };
    default:
      return { text: messageText.neverLifted, tone: "lost" };
  }
};

/** Pitch angle shown on the gauge zone colours. */
export const ZONES = { lift: LIFT_ANGLE, low: 20, high: 70, loop: LOOP_ANGLE, pivot: 45 } as const;

export const seatName = (seat: Seat): string => (seat === "p1" ? seatText.red : seatText.blue);
